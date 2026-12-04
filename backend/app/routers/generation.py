"""
Preview (PRD "6. Preview") and Generate (PRD "7. Generate") endpoints.
"""
from __future__ import annotations

import json
import re
import uuid

from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import FileResponse

from app.config import GENERATED_DIR
from app.models.schemas import GenerateRequest, GenerateJobStatus, ExportFormat
from app.services import project_store, generation_service

router = APIRouter(prefix="/api/projects", tags=["generation"])


@router.get("/{project_id}/preview/{row_index}")
def preview_certificate(project_id: str, row_index: int) -> Response:
    project = project_store.load_project(project_id)

    if project.template is None:
        raise HTTPException(status_code=400, detail="Upload a certificate template first")
    if not project.csv_rows:
        raise HTTPException(status_code=400, detail="Import participant data first to preview with real data")
    if row_index < 0 or row_index >= len(project.csv_rows):
        raise HTTPException(
            status_code=400,
            detail=f"row_index {row_index} out of range (0-{len(project.csv_rows) - 1})",
        )

    row = project.csv_rows[row_index]
    data, content_type, _ = generation_service.generate_single(project, row, ExportFormat.PNG)
    return Response(content=data, media_type=content_type)


@router.get("/{project_id}/preview-blank")
def preview_blank(project_id: str) -> Response:
    """
    Preview with placeholder tokens shown in brackets (e.g. "[name]") before
    participant data is imported.
    """
    project = project_store.load_project(project_id)
    if project.template is None:
        raise HTTPException(status_code=400, detail="Upload a certificate template first")

    from app.services.csv_service import extract_placeholders

    placeholders = extract_placeholders(project.elements)
    fake_row = {p: f"[{p}]" for p in placeholders}

    data, content_type, _ = generation_service.generate_single(project, fake_row, ExportFormat.PNG)
    return Response(content=data, media_type=content_type)


@router.get("/{project_id}/export-single/{row_index}")
def export_single_certificate(
    project_id: str,
    row_index: int,
    format: str = "pdf",
    filename_field: str | None = None,
) -> Response:
    """Download a single participant's certificate directly as PNG or PDF."""
    project = project_store.load_project(project_id)
    if project.template is None:
        raise HTTPException(status_code=400, detail="Upload a certificate template first")
    if not project.csv_rows or row_index < 0 or row_index >= len(project.csv_rows):
        raise HTTPException(status_code=404, detail="Participant row not found")

    row = project.csv_rows[row_index]
    fmt = ExportFormat.PNG if format.lower() == "png" else ExportFormat.PDF
    data, content_type, default_name = generation_service.generate_single(project, row, fmt)

    ext = "png" if fmt == ExportFormat.PNG else "pdf"
    if filename_field and filename_field in row and str(row[filename_field]).strip():
        stem = re.sub(r"[^\w\-. ]", "_", str(row[filename_field]).strip()).replace(" ", "_")[:80]
        filename = f"{stem}.{ext}"
    else:
        filename = f"certificate_{row_index + 1}.{ext}"

    return Response(
        content=data,
        media_type=content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/{project_id}/generate", response_model=GenerateJobStatus)
def generate(project_id: str, payload: GenerateRequest) -> GenerateJobStatus:
    project = project_store.load_project(project_id)
    job_id = uuid.uuid4().hex[:10]

    if payload.background:
        if payload.row_indices is not None:
            total = len([i for i in payload.row_indices if 0 <= i < len(project.csv_rows)])
        else:
            total = len(project.csv_rows) if project.csv_rows else 0

        status = GenerateJobStatus(
            job_id=job_id,
            status="queued",
            total=total,
            completed=0,
            failed=0,
            download_path=None,
            errors=[],
        )
        job_dir = GENERATED_DIR / project.id / job_id
        job_dir.mkdir(parents=True, exist_ok=True)
        (job_dir / "status.json").write_text(status.model_dump_json(indent=2), encoding="utf-8")

        generation_service.run_generation_job_background(
            project=project,
            fmt=payload.format,
            job_id=job_id,
            filename_field=payload.filename_field,
            row_indices=payload.row_indices,
        )
        return status

    return generation_service.run_generation_job(
        project=project,
        fmt=payload.format,
        job_id=job_id,
        filename_field=payload.filename_field,
        row_indices=payload.row_indices,
    )


@router.get("/{project_id}/generate/{job_id}/download")
def download_result(project_id: str, job_id: str) -> FileResponse:
    """Download the generated ZIP archive or combined PDF for a job."""
    job_dir = GENERATED_DIR / project_id / job_id
    zip_path = job_dir / "certificates.zip"
    pdf_path = job_dir / "certificates.pdf"

    project = project_store.load_project(project_id)
    safe_name = "".join(c for c in project.name if c.isalnum() or c in " -_").strip() or "certificates"
    slug = safe_name.replace(" ", "_")

    if zip_path.exists():
        return FileResponse(
            path=str(zip_path),
            media_type="application/zip",
            filename=f"{slug}_certificates.zip",
        )
    if pdf_path.exists():
        return FileResponse(
            path=str(pdf_path),
            media_type="application/pdf",
            filename=f"{slug}_certificates.pdf",
        )

    raise HTTPException(status_code=404, detail="Generated file not found")


@router.get("/{project_id}/generate/{job_id}/status", response_model=GenerateJobStatus)
def get_job_status(project_id: str, job_id: str) -> GenerateJobStatus:
    job_dir = GENERATED_DIR / project_id / job_id
    status_path = job_dir / "status.json"
    if not status_path.exists():
        raise HTTPException(status_code=404, detail="Job not found")
    try:
        data = json.loads(status_path.read_text(encoding="utf-8"))
        return GenerateJobStatus.model_validate(data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Could not read job status: {e}")
