"""
Bulk generation orchestration (PRD "7. Generate").

Takes a Project (template + elements + participant rows) and produces output
for every participant, per the requested ExportFormat:
  - ZIP_PDF      -> ZIP of individual PDFs (one PDF per participant)
  - ZIP_PNG      -> ZIP of individual PNGs (one PNG per participant)
  - COMBINED_PDF -> Single multi-page PDF containing all certificates
  - PDF / PNG    -> Direct individual files (or single-row generation)
"""
from __future__ import annotations

import os
import re
import socket
import threading
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional
from urllib.parse import urlparse

from app.config import TEMPLATES_DIR, GENERATED_DIR
from app.models.schemas import Project, ExportFormat, GenerateJobStatus
from app.services import render_engine

_PROGRESS_FLUSH_INTERVAL = 3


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


def _write_status(project_id: str, status: GenerateJobStatus) -> None:
    try:
        status_path = _job_dir(project_id, status.job_id) / "status.json"
        status_path.write_text(status.model_dump_json(indent=2), encoding="utf-8")
    except Exception:
        pass


def _redis_reachable(timeout: float = 0.25) -> bool:
    broker = os.environ.get("CELERY_BROKER_URL", "")
    if not broker:
        return False
    try:
        parsed = urlparse(broker)
        host = parsed.hostname or "localhost"
        port = parsed.port or 6379
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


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
    """Render all selected rows and write output + status.json."""
    if project.template is None:
        status = GenerateJobStatus(
            job_id=job_id,
            status="failed",
            total=0,
            completed=0,
            failed=0,
            errors=["Project has no template uploaded"],
        )
        _write_status(project.id, status)
        return status

    if not project.csv_rows:
        status = GenerateJobStatus(
            job_id=job_id,
            status="failed",
            total=0,
            completed=0,
            failed=0,
            errors=["No participant data imported for this project"],
        )
        _write_status(project.id, status)
        return status

    rows = project.csv_rows
    if row_indices is not None:
        rows = [rows[i] for i in row_indices if 0 <= i < len(rows)]

    if not rows:
        status = GenerateJobStatus(
            job_id=job_id,
            status="failed",
            total=0,
            completed=0,
            failed=0,
            errors=["No matching participant rows selected for generation"],
        )
        _write_status(project.id, status)
        return status

    total = len(rows)
    completed = 0
    failed = 0
    errors: List[str] = []

    _write_status(
        project.id,
        GenerateJobStatus(
            job_id=job_id,
            status="running",
            total=total,
            completed=0,
            failed=0,
            download_path=None,
            errors=[],
        ),
    )

    out_dir = _job_dir(project.id, job_id)
    is_zip = fmt in (ExportFormat.ZIP_PDF, ExportFormat.ZIP_PNG)
    is_combined_pdf = fmt == ExportFormat.COMBINED_PDF
    zip_path = out_dir / "certificates.zip"
    combined_pdf_path = out_dir / "certificates.pdf"

    template_path = TEMPLATES_DIR / project.template.stored_path

    zf: Optional[zipfile.ZipFile] = None
    pdf_writer: Optional[render_engine.CombinedPdfWriter] = None

    if is_zip:
        zf = zipfile.ZipFile(zip_path, mode="w", compression=zipfile.ZIP_DEFLATED)
    elif is_combined_pdf:
        pdf_writer = render_engine.CombinedPdfWriter()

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

                if is_combined_pdf and pdf_writer is not None:
                    pdf_writer.add_image(img)
                else:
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

            if (idx + 1) % _PROGRESS_FLUSH_INTERVAL == 0 or (idx + 1) == total:
                _write_status(
                    project.id,
                    GenerateJobStatus(
                        job_id=job_id,
                        status="running",
                        total=total,
                        completed=completed,
                        failed=failed,
                        download_path=None,
                        errors=errors[:20],
                    ),
                )
    finally:
        if zf is not None:
            zf.close()
        if pdf_writer is not None and completed > 0:
            combined_pdf_path.write_bytes(pdf_writer.finish())

    if is_zip:
        download_path = f"{project.id}/{job_id}/certificates.zip"
    elif is_combined_pdf:
        download_path = f"{project.id}/{job_id}/certificates.pdf"
    else:
        download_path = f"{project.id}/{job_id}"

    status = GenerateJobStatus(
        job_id=job_id,
        status="completed" if failed == 0 else ("completed" if completed > 0 else "failed"),
        total=total,
        completed=completed,
        failed=failed,
        download_path=download_path if completed > 0 else None,
        errors=errors[:20],
    )
    _write_status(project.id, status)
    return status


def run_generation_job_background(
    project: Project,
    fmt: ExportFormat,
    job_id: str,
    filename_field: Optional[str] = None,
    row_indices: Optional[List[int]] = None,
) -> None:
    """Dispatch background job via Celery if Redis is reachable, else thread."""
    if _redis_reachable():
        try:
            from app.tasks import generate_job_task

            generate_job_task.apply_async(
                args=(
                    project.id,
                    fmt.value if hasattr(fmt, "value") else str(fmt),
                    job_id,
                    filename_field,
                    row_indices,
                ),
                queue="generation",
            )
            return
        except Exception:
            pass

    def target():
        run_generation_job(
            project,
            fmt,
            job_id,
            filename_field=filename_field,
            row_indices=row_indices,
        )

    thread = threading.Thread(target=target, daemon=True)
    thread.start()
