"""
Certificate template upload (PRD "2. Upload Certificate Template").

Supports PNG, JPG, PDF per spec. PDF templates are rasterized to a PNG
background at import time since the rendering engine composites onto a
raster image (Pillow); this keeps render_engine simple while still letting
organizers start from a PDF they already have.
"""
from __future__ import annotations

import io
import uuid
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException
from PIL import Image

from app.config import TEMPLATES_DIR, MAX_TEMPLATE_SIZE_MB, ALLOWED_TEMPLATE_TYPES
from app.models.schemas import Project, TemplateInfo
from app.services import project_store

router = APIRouter(prefix="/api/projects", tags=["templates"])


def _rasterize_pdf_first_page(raw: bytes, out_path: Path) -> tuple[int, int]:
    """Convert the first page of an uploaded PDF template into a PNG."""
    try:
        import fitz  # PyMuPDF
    except ImportError:
        raise HTTPException(
            status_code=500,
            detail="PDF template support requires PyMuPDF (pip install pymupdf)",
        )
    doc = fitz.open(stream=raw, filetype="pdf")
    if doc.page_count == 0:
        raise HTTPException(status_code=400, detail="Uploaded PDF has no pages")
    page = doc.load_page(0)
    # Render at 2x scale for print-quality output on the resulting certificates.
    mat = fitz.Matrix(2, 2)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    pix.save(str(out_path))
    return pix.width, pix.height


@router.post("/{project_id}/template", response_model=Project)
async def upload_template(project_id: str, file: UploadFile = File(...)) -> Project:
    project = project_store.load_project(project_id)

    if file.content_type not in ALLOWED_TEMPLATE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{file.content_type}'. Allowed: PNG, JPG, PDF.",
        )

    raw = await file.read()
    size_mb = len(raw) / (1024 * 1024)
    if size_mb > MAX_TEMPLATE_SIZE_MB:
        raise HTTPException(
            status_code=400,
            detail=f"File too large ({size_mb:.1f}MB). Max is {MAX_TEMPLATE_SIZE_MB}MB.",
        )

    project_dir = TEMPLATES_DIR / project.id
    project_dir.mkdir(parents=True, exist_ok=True)

    ext = "png"
    stored_name = f"template_{uuid.uuid4().hex[:8]}.png"
    stored_path_rel = f"{project.id}/{stored_name}"
    stored_full_path = project_dir / stored_name

    if file.content_type == "application/pdf":
        width, height = _rasterize_pdf_first_page(raw, stored_full_path)
    else:
        try:
            img = Image.open(io.BytesIO(raw))
            img.verify()
            img = Image.open(io.BytesIO(raw)).convert("RGB")
        except Exception:
            raise HTTPException(status_code=400, detail="Could not read uploaded image file")
        img.save(stored_full_path, format="PNG")
        width, height = img.width, img.height

    project.template = TemplateInfo(
        filename=file.filename or "template",
        stored_path=stored_path_rel,
        content_type=file.content_type,
        width_px=width,
        height_px=height,
    )
    project_store.save_project(project)
    return project


@router.post("/{project_id}/assets", response_model=dict)
async def upload_asset(project_id: str, file: UploadFile = File(...)) -> dict:
    """
    Upload a static asset (signature image, club logo) to attach to an
    IMAGE/SIGNATURE/LOGO element's `asset_path`. Separate from the main
    template so a project can have a background plus multiple stamps/logos.
    """
    project = project_store.load_project(project_id)  # validates project exists

    if file.content_type not in {"image/png", "image/jpeg", "image/jpg"}:
        raise HTTPException(status_code=400, detail="Assets must be PNG or JPG images")

    raw = await file.read()
    if len(raw) / (1024 * 1024) > MAX_TEMPLATE_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large. Max is {MAX_TEMPLATE_SIZE_MB}MB.")

    try:
        img = Image.open(io.BytesIO(raw)).convert("RGBA")
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read uploaded image file")

    project_dir = TEMPLATES_DIR / project.id
    project_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"asset_{uuid.uuid4().hex[:8]}.png"
    img.save(project_dir / stored_name, format="PNG")

    return {"asset_path": f"{project.id}/{stored_name}", "width": img.width, "height": img.height}
