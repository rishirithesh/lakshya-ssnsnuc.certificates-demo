"""
Preview (PRD "6. Preview") and Generate (PRD "7. Generate") endpoints.

Preview renders a single participant's certificate on demand as a PNG so
the frontend editor/preview pane can show exactly what the final output
will look like ("Navigate between participants to verify formatting").

Generate runs the full bulk job and returns a downloadable ZIP (or single
file for a one-row generation), matching the "Bulk Export" MVP feature.
"""
from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import FileResponse

from app.config import GENERATED_DIR
from app.models.schemas import GenerateRequest, GenerateJobStatus, ExportFormat
from app.services import project_store, generation_service
import json
from app.config import GENERATED_DIR

router = APIRouter(prefix="/api/projects", tags=["generation"])


@router.get("/{project_id}/preview/{row_index}")
def preview_certificate(project_id: str, row_index: int) -> Response:
    project = project_store.load_project(project_id)

    if project.template is None:
        raise HTTPException(status_code=400, detail="Upload a certificate template first")
    if not project.csv_rows:
        raise HTTPException(status_code=400, detail="Import a CSV first to preview with real data")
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
    Preview with placeholder tokens left visible (e.g. shows literal
    "{{name}}") — useful right after designing, before any CSV is
    imported, so organizers can sanity-check layout immediately.
    """
    project = project_store.load_project(project_id)
    if project.template is None:
        raise HTTPException(status_code=400, detail="Upload a certificate template first")

    # Build a synthetic row that maps every placeholder to itself wrapped in
    # brackets, e.g. {{name}} -> "[name]", so it's visually obvious this is
    # a design-time preview rather than real data.
    from app.services.csv_service import extract_placeholders
    placeholders = extract_placeholders(project.elements)
    fake_row = {p: f"[{p}]" for p in placeholders}

    data, content_type, _ = generation_service.generate_single(project, fake_row, ExportFormat.PNG)
    return Response(content=data, media_type=content_type)


@router.post("/{project_id}/generate", response_model=GenerateJobStatus)
def generate(project_id: str, payload: GenerateRequest) -> GenerateJobStatus:
    project = project_store.load_project(project_id)
    job_id = uuid.uuid4().hex[:10]

    if payload.background:
        # Start background job via Celery (preferred) or fall back to thread.
        generation_service.run_generation_job_background(
            project=project,
            fmt=payload.format,
            job_id=job_id,
            filename_field=payload.filename_field,
            row_indices=payload.row_indices,
        )
        status = GenerateJobStatus(
            job_id=job_id,
            status="queued",
            total=len(project.csv_rows) if project.csv_rows else 0,
            completed=0,
            failed=0,
            download_path=None,
            errors=[],
        )
        # persist initial status
        job_dir = GENERATED_DIR / project.id / job_id
        job_dir.mkdir(parents=True, exist_ok=True)
        (job_dir / "status.json").write_text(status.model_dump_json(indent=2), encoding="utf-8")
        return status

    status = generation_service.run_generation_job(
        project=project,
        fmt=payload.format,
        job_id=job_id,
        filename_field=payload.filename_field,
        row_indices=payload.row_indices,
    )
    return status


@router.get("/{project_id}/generate/{job_id}/download")
def download_result(project_id: str, job_id: str) -> FileResponse:
    """
    Download the ZIP produced by a prior /generate call. For single-file
    (non-ZIP) jobs the caller should instead re-request via /generate with
    row_indices=[i] and stream the direct response — this endpoint targets
    the common bulk-ZIP path.
    """
    job_dir = GENERATED_DIR / project_id / job_id
    zip_path = job_dir / "certificates.zip"
    if not zip_path.exists():
        raise HTTPException(status_code=404, detail="Generated file not found or job did not produce a ZIP")

    project = project_store.load_project(project_id)
    safe_name = "".join(c for c in project.name if c.isalnum() or c in " -_").strip() or "certificates"
    download_name = f"{safe_name.replace(' ', '_')}_certificates.zip"

    return FileResponse(
        path=str(zip_path),
        media_type="application/zip",
        filename=download_name,
    )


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
