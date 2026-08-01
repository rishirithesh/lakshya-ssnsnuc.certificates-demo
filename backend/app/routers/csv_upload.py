"""
CSV import endpoint (PRD "5. Upload CSV").
"""
from __future__ import annotations

from fastapi import APIRouter, UploadFile, File, HTTPException

from app.models.schemas import Project, CsvImportResult
from app.services import project_store, csv_service

router = APIRouter(prefix="/api/projects", tags=["csv"])


@router.post("/{project_id}/csv", response_model=CsvImportResult)
async def upload_csv(project_id: str, file: UploadFile = File(...)) -> CsvImportResult:
    project = project_store.load_project(project_id)

    if not (file.filename or "").lower().endswith(".csv") and file.content_type not in (
        "text/csv", "application/vnd.ms-excel", "application/csv", "text/plain",
    ):
        raise HTTPException(status_code=400, detail="Please upload a .csv file")

    raw = await file.read()
    df, result = csv_service.import_csv(raw, project.elements)

    project.csv_columns = result.columns
    project.csv_row_count = result.row_count
    project.csv_filename = file.filename
    project.csv_rows = csv_service.rows_to_dicts(df)
    project_store.save_project(project)

    return result


@router.get("/{project_id}/csv/rows", response_model=dict)
def get_csv_rows(project_id: str, offset: int = 0, limit: int = 50) -> dict:
    """Paginated row fetch for the frontend's data table view."""
    project = project_store.load_project(project_id)
    rows = project.csv_rows[offset: offset + limit]
    return {
        "rows": rows,
        "total": len(project.csv_rows),
        "offset": offset,
        "limit": limit,
        "columns": project.csv_columns,
    }


@router.delete("/{project_id}/csv", response_model=Project)
def clear_csv(project_id: str) -> Project:
    project = project_store.load_project(project_id)
    project.csv_columns = []
    project.csv_row_count = 0
    project.csv_filename = None
    project.csv_rows = []
    project_store.save_project(project)
    return project
