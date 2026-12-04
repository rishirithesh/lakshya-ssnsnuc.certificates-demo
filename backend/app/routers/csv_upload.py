"""
Excel (.xlsx/.xls) & CSV import and participant data endpoints.
"""
from __future__ import annotations

from typing import Dict, Any, Optional

from fastapi import APIRouter, UploadFile, File, HTTPException, Query, Response
from pydantic import BaseModel

from app.config import UPLOADS_TMP_DIR, SAMPLE_CSV_PATH
from app.models.schemas import Project, CsvImportResult
from app.services import project_store, csv_service

router = APIRouter(prefix="/api/projects", tags=["csv"])

_ALLOWED_TABULAR_EXTS = (".csv", ".xlsx", ".xls")
_ALLOWED_TABULAR_MIMES = {
    "text/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/csv",
    "text/plain",
    "application/octet-stream",
}


class RowPayload(BaseModel):
    row: Dict[str, Any]


def _apply_dataframe_to_project(
    project: Project,
    df,
    result: CsvImportResult,
    filename: str,
) -> CsvImportResult:
    project.csv_columns = result.columns
    project.csv_row_count = result.row_count
    project.csv_filename = filename
    project.csv_rows = csv_service.rows_to_dicts(df)
    project_store.save_project(project)
    return result


@router.post("/{project_id}/csv", response_model=CsvImportResult)
async def upload_csv(
    project_id: str,
    file: UploadFile = File(...),
    sheet_name: Optional[str] = Query(default=None),
) -> CsvImportResult:
    project = project_store.load_project(project_id)
    fname = (file.filename or "").lower()

    if not fname.endswith(_ALLOWED_TABULAR_EXTS) and file.content_type not in _ALLOWED_TABULAR_MIMES:
        raise HTTPException(
            status_code=400,
            detail="Please upload an Excel (.xlsx, .xls) or .csv file",
        )

    raw = await file.read()
    df, result = csv_service.import_tabular(
        raw,
        project.elements,
        filename=file.filename,
        sheet_name=sheet_name,
    )

    # Cache Excel workbook temporarily so user can switch sheets without re-uploading.
    if csv_service.is_excel_filename(file.filename):
        ext = ".xls" if fname.endswith(".xls") else ".xlsx"
        tmp_path = UPLOADS_TMP_DIR / f"{project.id}{ext}"
        tmp_path.write_bytes(raw)
    else:
        for p in UPLOADS_TMP_DIR.glob(f"{project.id}.xl*"):
            p.unlink(missing_ok=True)

    return _apply_dataframe_to_project(project, df, result, file.filename or "participants.csv")


@router.post("/{project_id}/csv/switch-sheet", response_model=CsvImportResult)
def switch_excel_sheet(project_id: str, sheet_name: str = Query(...)) -> CsvImportResult:
    project = project_store.load_project(project_id)
    excel_file = next(iter(UPLOADS_TMP_DIR.glob(f"{project.id}.xl*")), None)
    if excel_file is None or not excel_file.exists():
        raise HTTPException(status_code=404, detail="No cached Excel workbook found; please re-upload")

    raw = excel_file.read_bytes()
    df, result = csv_service.import_tabular(
        raw,
        project.elements,
        filename=excel_file.name,
        sheet_name=sheet_name,
    )
    return _apply_dataframe_to_project(project, df, result, project.csv_filename or excel_file.name)


@router.get("/{project_id}/csv/template")
def download_data_template(project_id: str, format: str = Query(default="xlsx")) -> Response:
    """Download an Excel (.xlsx) or CSV starter sheet matching canvas placeholders."""
    project = project_store.load_project(project_id)
    placeholders = sorted(csv_service.extract_placeholders(project.elements))
    cols = placeholders or project.csv_columns or ["name", "event", "position", "department", "date"]

    fmt = "csv" if format.lower() == "csv" else "xlsx"
    data = csv_service.build_sample_workbook_bytes(cols, fmt=fmt)

    safe_name = "".join(c for c in project.name if c.isalnum() or c in " -_").strip() or "participants"
    slug = safe_name.replace(" ", "_")

    if fmt == "csv":
        return Response(
            content=data,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{slug}_template.csv"'},
        )
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{slug}_template.xlsx"'},
    )


@router.post("/{project_id}/sample-data", response_model=CsvImportResult)
def load_sample_data(project_id: str) -> CsvImportResult:
    """Load the bundled sample participants dataset in one click."""
    project = project_store.load_project(project_id)
    if not SAMPLE_CSV_PATH.exists():
        raise HTTPException(status_code=404, detail="Sample participants file not found")

    raw = SAMPLE_CSV_PATH.read_bytes()
    df, result = csv_service.import_tabular(raw, project.elements, filename="sample-participants.csv")
    return _apply_dataframe_to_project(project, df, result, "sample-participants.csv")


@router.get("/{project_id}/csv/rows", response_model=dict)
def get_csv_rows(project_id: str, offset: int = 0, limit: int = 50, q: str = "") -> dict:
    """Paginated & searchable row fetch for the frontend's data table view."""
    project = project_store.load_project(project_id)
    indexed_rows = list(enumerate(project.csv_rows))
    query = q.strip().lower()
    if query:
        indexed_rows = [
            (idx, row)
            for idx, row in indexed_rows
            if any(query in str(v).lower() for v in row.values())
        ]

    sliced = indexed_rows[offset: offset + limit]
    return {
        "rows": [{"index": idx, "data": row} for idx, row in sliced],
        "total": len(indexed_rows),
        "total_all": len(project.csv_rows),
        "offset": offset,
        "limit": limit,
        "columns": project.csv_columns,
    }


@router.post("/{project_id}/csv/rows", response_model=Project)
def add_csv_row(project_id: str, payload: RowPayload) -> Project:
    project = project_store.load_project(project_id)
    if not project.csv_columns:
        cols = sorted(csv_service.extract_placeholders(project.elements)) or ["name", "event", "position", "date"]
        project.csv_columns = cols
        project.csv_filename = project.csv_filename or "manual_entries.xlsx"

    clean_row = {col: str(payload.row.get(col, "")).strip() for col in project.csv_columns}
    project.csv_rows.append(clean_row)
    project.csv_row_count = len(project.csv_rows)
    return project_store.save_project(project)


@router.patch("/{project_id}/csv/rows/{row_index}", response_model=Project)
def update_csv_row(project_id: str, row_index: int, payload: RowPayload) -> Project:
    project = project_store.load_project(project_id)
    if row_index < 0 or row_index >= len(project.csv_rows):
        raise HTTPException(status_code=404, detail="Participant row not found")

    existing = dict(project.csv_rows[row_index])
    for col in project.csv_columns:
        if col in payload.row:
            existing[col] = str(payload.row[col]).strip()
    project.csv_rows[row_index] = existing
    return project_store.save_project(project)


@router.delete("/{project_id}/csv/rows/{row_index}", response_model=Project)
def delete_csv_row(project_id: str, row_index: int) -> Project:
    project = project_store.load_project(project_id)
    if row_index < 0 or row_index >= len(project.csv_rows):
        raise HTTPException(status_code=404, detail="Participant row not found")

    project.csv_rows.pop(row_index)
    project.csv_row_count = len(project.csv_rows)
    return project_store.save_project(project)


@router.delete("/{project_id}/csv", response_model=Project)
def clear_csv(project_id: str) -> Project:
    project = project_store.load_project(project_id)
    project.csv_columns = []
    project.csv_row_count = 0
    project.csv_filename = None
    project.csv_rows = []
    for p in UPLOADS_TMP_DIR.glob(f"{project.id}.xl*"):
        p.unlink(missing_ok=True)
    project_store.save_project(project)
    return project
