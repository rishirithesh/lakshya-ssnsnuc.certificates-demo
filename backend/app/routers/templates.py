"""
Certificate template upload, starter templates, and club brand assets.
"""
from __future__ import annotations

import io
import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, UploadFile, File, HTTPException, Query
from PIL import Image

from app.config import (
    TEMPLATES_DIR,
    STARTER_TEMPLATES_DIR,
    BRAND_ASSETS_DIR,
    MAX_TEMPLATE_SIZE_MB,
    ALLOWED_TEMPLATE_TYPES,
)
from app.models.schemas import Project, TemplateInfo, CanvasElement, ElementType, TextAlign
from app.services import project_store

router = APIRouter(tags=["templates"])

STARTER_TEMPLATES_META = [
    {
        "id": "ssn-lakshya-workshop",
        "filename": "ssn-lakshya-workshop.png",
        "name": "SSN Lakshya Workshop",
        "description": "Official SSN & Lakshya navy-and-gold workshop certificate with signature lines.",
    },
    {
        "id": "excellence-copper",
        "filename": "excellence-copper.png",
        "name": "Certificate of Achievement",
        "description": "Warm cream & copper border layout ideal for hackathons, symposiums, and winners.",
    },
    {
        "id": "classic-minimal",
        "filename": "classic-minimal.png",
        "name": "Classic Minimal",
        "description": "Clean open certificate background ready for any club or department event.",
    },
]

BRAND_ASSETS_META = [
    {
        "id": "lakshya-logo",
        "filename": "lakshya-logo.png",
        "name": "SSN Lakshya Logo",
        "description": "Official transparent Lakshya emblem",
    },
    {
        "id": "ssn-logo",
        "filename": "ssn-logo.webp",
        "name": "SSN Logo (White)",
        "description": "Official SSN wordmark (best on dark headers)",
    },
]


def _default_elements_for_template(width: int, height: int) -> List[CanvasElement]:
    """Sensible initial placeholders sized to the starter template."""
    return [
        CanvasElement(
            type=ElementType.TEXT,
            x=round(width * 0.125),
            y=round(height * 0.34),
            width=round(width * 0.75),
            height=round(height * 0.09),
            content="{{name}}",
            font_family="DejaVuSerif",
            font_size=max(32, round(height * 0.05)),
            font_weight="bold",
            color="#012A4A",
            align=TextAlign.CENTER,
            z_index=1,
        ),
        CanvasElement(
            type=ElementType.TEXT,
            x=round(width * 0.15),
            y=round(height * 0.48),
            width=round(width * 0.70),
            height=round(height * 0.10),
            content="of {{department}} for active participation in {{event}} ({{position}})",
            font_family="DejaVuSans",
            font_size=max(18, round(height * 0.024)),
            font_weight="normal",
            color="#383D4C",
            align=TextAlign.CENTER,
            line_height=1.35,
            z_index=2,
        ),
        CanvasElement(
            type=ElementType.TEXT,
            x=round(width * 0.25),
            y=round(height * 0.64),
            width=round(width * 0.50),
            height=round(height * 0.05),
            content="Held on {{date}}",
            font_family="DejaVuSans",
            font_size=max(14, round(height * 0.019)),
            font_weight="normal",
            color="#6B7288",
            align=TextAlign.CENTER,
            z_index=3,
        ),
    ]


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
    mat = fitz.Matrix(2, 2)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    pix.save(str(out_path))
    return pix.width, pix.height


def _is_pdf(file: UploadFile) -> bool:
    fname = (file.filename or "").lower()
    return file.content_type == "application/pdf" or fname.endswith(".pdf")


def _is_allowed_image(file: UploadFile) -> bool:
    fname = (file.filename or "").lower()
    return (
        file.content_type in {"image/png", "image/jpeg", "image/jpg", "image/webp"}
        or fname.endswith((".png", ".jpg", ".jpeg", ".webp"))
    )


@router.get("/api/starter-templates", response_model=list)
def list_starter_templates() -> list:
    items = []
    for meta in STARTER_TEMPLATES_META:
        p = STARTER_TEMPLATES_DIR / meta["filename"]
        if not p.exists():
            continue
        with Image.open(p) as im:
            w, h = im.size
        items.append(
            {
                "id": meta["id"],
                "name": meta["name"],
                "description": meta["description"],
                "width_px": w,
                "height_px": h,
                "thumbnail_url": f"/static/starters/{meta['filename']}",
            }
        )
    return items


@router.get("/api/brand-assets", response_model=list)
def list_brand_assets() -> list:
    items = []
    for meta in BRAND_ASSETS_META:
        p = BRAND_ASSETS_DIR / meta["filename"]
        if not p.exists():
            continue
        with Image.open(p) as im:
            w, h = im.size
        items.append(
            {
                "id": meta["id"],
                "name": meta["name"],
                "description": meta["description"],
                "width": w,
                "height": h,
                "url": f"/static/brand/{meta['filename']}",
            }
        )
    return items


@router.post("/api/projects/{project_id}/starter-template/{template_id}", response_model=Project)
def apply_starter_template(
    project_id: str,
    template_id: str,
    with_defaults: bool = Query(default=True),
) -> Project:
    project = project_store.load_project(project_id)
    meta = next((m for m in STARTER_TEMPLATES_META if m["id"] == template_id), None)
    if meta is None:
        raise HTTPException(status_code=404, detail="Starter template not found")

    src = STARTER_TEMPLATES_DIR / meta["filename"]
    if not src.exists():
        raise HTTPException(status_code=404, detail="Starter template file missing")

    project_dir = TEMPLATES_DIR / project.id
    project_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"template_{uuid.uuid4().hex[:8]}.png"
    dst = project_dir / stored_name

    with Image.open(src) as im:
        rgb = im.convert("RGB")
        rgb.save(dst, format="PNG")
        width, height = rgb.size

    project.template = TemplateInfo(
        filename=meta["filename"],
        stored_path=f"{project.id}/{stored_name}",
        content_type="image/png",
        width_px=width,
        height_px=height,
    )
    if with_defaults and not project.elements:
        project.elements = _default_elements_for_template(width, height)

    return project_store.save_project(project)


@router.post("/api/projects/{project_id}/brand-asset/{asset_id}", response_model=dict)
def attach_brand_asset(project_id: str, asset_id: str) -> dict:
    project = project_store.load_project(project_id)
    meta = next((m for m in BRAND_ASSETS_META if m["id"] == asset_id), None)
    if meta is None:
        raise HTTPException(status_code=404, detail="Brand asset not found")

    src = BRAND_ASSETS_DIR / meta["filename"]
    if not src.exists():
        raise HTTPException(status_code=404, detail="Brand asset file missing")

    project_dir = TEMPLATES_DIR / project.id
    project_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"asset_{uuid.uuid4().hex[:8]}.png"
    dst = project_dir / stored_name

    with Image.open(src) as im:
        rgba = im.convert("RGBA")
        rgba.save(dst, format="PNG")
        w, h = rgba.size

    return {"asset_path": f"{project.id}/{stored_name}", "width": w, "height": h}


@router.post("/api/projects/{project_id}/template", response_model=Project)
async def upload_template(project_id: str, file: UploadFile = File(...)) -> Project:
    project = project_store.load_project(project_id)

    is_pdf = _is_pdf(file)
    is_img = _is_allowed_image(file)
    if not is_pdf and not is_img and file.content_type not in ALLOWED_TEMPLATE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{file.content_type}'. Allowed: PNG, JPG, WEBP, PDF.",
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

    stored_name = f"template_{uuid.uuid4().hex[:8]}.png"
    stored_path_rel = f"{project.id}/{stored_name}"
    stored_full_path = project_dir / stored_name

    if is_pdf:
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
        content_type=file.content_type or "image/png",
        width_px=width,
        height_px=height,
    )
    project_store.save_project(project)
    return project


@router.post("/api/projects/{project_id}/assets", response_model=dict)
async def upload_asset(project_id: str, file: UploadFile = File(...)) -> dict:
    """Upload a static asset (signature image, club logo) for an IMAGE/SIGNATURE/LOGO element."""
    project = project_store.load_project(project_id)

    if not _is_allowed_image(file):
        raise HTTPException(status_code=400, detail="Assets must be PNG, JPG, or WEBP images")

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
