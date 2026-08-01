"""
Bulk generation orchestration (PRD "7. Generate").

Takes a Project (template + elements + CSV rows) and produces output for
every participant, per the requested ExportFormat:
  - PDF        -> single combined PDF is NOT what "Individual PDFs" means;
                  per PRD this means one PDF per participant, so multiple
                  files -> ZIP of PDFs (ZIP_PDF)
  - PNG        -> ZIP of PNGs (ZIP_PNG)
  - single row -> returns the single file directly without zipping, used by
                  the preview/re-generate-one-row flow.

Uses Python's stdlib zipfile per the architecture spec ("zipfile (ZIP
generation)").
"""
from __future__ import annotations

import re
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional

from app.config import TEMPLATES_DIR, GENERATED_DIR
from app.models.schemas import Project, ExportFormat, GenerateJobStatus
from app.services import render_engine
from app.services.project_store import save_project
from app.models.schemas import ExportFormat
import json
import threading


def _safe_filename(value: str, fallback: str) -> str:
    value = (value or "").strip()
    if not value:
        value = fallback
    value = re.sub(r"[^\w\-. ]", "_", value)
    value = value.strip().replace(" ", "_")
    return value[:100] or fallback


def _job_dir(project_id: str, job_id: str) -> Path:
    d = GENERATED_DIR / project_id / job_id
    d.mkdir(parents=True, exist_ok=True)
    return d


def generate_single(
    project: Project,
    row: Dict[str, Any],
    fmt: ExportFormat,
) -> tuple[bytes, str, str]:
    """Render one certificate and return (bytes, content_type, filename)."""
    if project.template is None:
        raise ValueError("Project has no template uploaded")

    template_path = TEMPLATES_DIR / project.template.stored_path
    img = render_engine.render_certificate(
        template_path=template_path,
        elements=project.elements,
        row=row,
        assets_root=TEMPLATES_DIR,
    )

    if fmt in (ExportFormat.PNG, ExportFormat.ZIP_PNG):
        data = render_engine.image_to_png_bytes(img)
        return data, "image/png", "certificate.png"
    else:
        data = render_engine.image_to_pdf_bytes(img)
        return data, "application/pdf", "certificate.pdf"


def run_generation_job(
    project: Project,
    fmt: ExportFormat,
    job_id: str,
    filename_field: Optional[str] = None,
    row_indices: Optional[List[int]] = None,
) -> GenerateJobStatus:
    """
    Synchronous bulk generation (MVP scope: no background task queue —
    acceptable given target scale of "hundreds or thousands" of
    certificates, which Pillow can render in well under a minute; can be
    swapped for a background worker later without changing this function's
    contract).
    """
    if project.template is None:
        return GenerateJobStatus(
            job_id=job_id, status="failed", total=0, completed=0, failed=0,
            errors=["Project has no template uploaded"],
        )
    if not project.csv_rows:
        return GenerateJobStatus(
            job_id=job_id, status="failed", total=0, completed=0, failed=0,
            errors=["No CSV data imported for this project"],
        )

    rows = project.csv_rows
    if row_indices is not None:
        rows = [rows[i] for i in row_indices if 0 <= i < len(rows)]

    total = len(rows)
    completed = 0
    failed = 0
    errors: List[str] = []

    out_dir = _job_dir(project.id, job_id)
    is_zip = fmt in (ExportFormat.ZIP_PDF, ExportFormat.ZIP_PNG)
    zip_path = out_dir / "certificates.zip"

    template_path = TEMPLATES_DIR / project.template.stored_path

    zf: Optional[zipfile.ZipFile] = None
    if is_zip:
        zf = zipfile.ZipFile(zip_path, mode="w", compression=zipfile.ZIP_DEFLATED)

    used_names: Dict[str, int] = {}

    try:
        for idx, row in enumerate(rows):
            try:
                img = render_engine.render_certificate(
                    template_path=template_path,
                    elements=project.elements,
                    row=row,
                    assets_root=TEMPLATES_DIR,
                )

                if fmt in (ExportFormat.PNG, ExportFormat.ZIP_PNG):
                    data = render_engine.image_to_png_bytes(img)
                    ext = "png"
                else:
                    data = render_engine.image_to_pdf_bytes(img)
                    ext = "pdf"

                if filename_field and filename_field in row:
                    base_name = _safe_filename(str(row[filename_field]), f"certificate_{idx+1}")
                else:
                    base_name = f"certificate_{idx+1}"

                # De-duplicate names (two participants might share a name).
                count = used_names.get(base_name, 0)
                used_names[base_name] = count + 1
                final_name = base_name if count == 0 else f"{base_name}_{count+1}"
                out_filename = f"{final_name}.{ext}"

                if zf is not None:
                    zf.writestr(out_filename, data)
                else:
                    (out_dir / out_filename).write_bytes(data)

                completed += 1
            except Exception as e:
                failed += 1
                errors.append(f"Row {idx + 1}: {e}")
    finally:
        if zf is not None:
            zf.close()

    status = GenerateJobStatus(
        job_id=job_id,
        status="completed" if failed == 0 else ("completed" if completed > 0 else "failed"),
        total=total,
        completed=completed,
        failed=failed,
        download_path=f"{project.id}/{job_id}/certificates.zip" if is_zip else f"{project.id}/{job_id}",
        errors=errors[:20],  # cap error list size
    )
    # Persist status to disk for background job polling
    try:
        status_path = _job_dir(project.id, job_id) / "status.json"
        status_path.write_text(status.model_dump_json(indent=2), encoding="utf-8")
    except Exception:
        pass
    return status


def run_generation_job_background(project: Project, fmt: ExportFormat, job_id: str, filename_field: Optional[str] = None, row_indices: Optional[List[int]] = None) -> None:
    """Dispatch background job via Celery if available, otherwise fall back to threading (MVP).

    This keeps a working default in development while enabling production-grade
    background processing when Redis + Celery are configured in Docker.
    """
    try:
        # Try to enqueue via Celery task
        from app.tasks import generate_job_task

        generate_job_task.apply_async(
            args=(project.id, fmt.value if hasattr(fmt, 'value') else str(fmt), job_id, filename_field, row_indices),
            queue="generation",
        )
        return
    except Exception:
        # Fall back to in-process threading for environments without Celery
        def target():
            status = run_generation_job(project, fmt, job_id, filename_field=filename_field, row_indices=row_indices)
            return status

        thread = threading.Thread(target=target, daemon=True)
        thread.start()
        return
