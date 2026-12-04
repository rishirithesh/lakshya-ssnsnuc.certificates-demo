"""
Pydantic schemas shared across routers.

The core object is a Project: it bundles the template reference plus a list
of CanvasElements (the drag/resize/rotate-able text, image, signature, logo
elements described in the PRD's "3. Design Certificate" step) and is
persisted to disk as JSON (PRD "Project Save" MVP feature).
"""
from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional, List, Dict, Any
from uuid import uuid4

from pydantic import BaseModel, Field, ConfigDict


def new_id() -> str:
    return uuid4().hex[:12]


class ElementType(str, Enum):
    TEXT = "text"
    IMAGE = "image"
    SIGNATURE = "signature"
    LOGO = "logo"


class TextAlign(str, Enum):
    LEFT = "left"
    CENTER = "center"
    RIGHT = "right"


class CanvasElement(BaseModel):
    """
    A single placeable element on the certificate canvas.

    For TEXT elements, `content` may contain {{placeholder}} tokens which
    are resolved per-participant at generation time (PRD "4. Dynamic
    Variables"). For IMAGE / SIGNATURE / LOGO elements, `asset_path` points
    at a static uploaded asset OR `content` can itself be a placeholder like
    "{{signature}}" that resolves to a per-row image path from the CSV.
    """
    id: str = Field(default_factory=new_id)
    type: ElementType
    x: float = 100.0
    y: float = 100.0
    width: float = 200.0
    height: float = 60.0
    rotation: float = 0.0  # degrees

    # Text-specific
    content: str = ""
    font_family: str = "DejaVuSans"
    font_size: int = 32
    font_weight: str = "normal"  # normal | bold
    font_style: str = "normal"   # normal | italic
    color: str = "#1a1a1a"
    align: TextAlign = TextAlign.CENTER
    line_height: float = 1.2
    letter_spacing: float = 0.0

    # Image/signature/logo-specific
    asset_path: Optional[str] = None  # relative path under storage/templates
    opacity: float = 1.0
    z_index: int = 0

    model_config = ConfigDict(use_enum_values=True)


class TemplateInfo(BaseModel):
    filename: str
    stored_path: str  # relative path under TEMPLATES_DIR
    content_type: str
    width_px: int
    height_px: int


class Project(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    template: Optional[TemplateInfo] = None
    elements: List[CanvasElement] = Field(default_factory=list)

    # Cached list of column names from the last CSV import, used by the
    # frontend to populate the placeholder picker without re-uploading.
    csv_columns: List[str] = Field(default_factory=list)
    csv_row_count: int = 0
    csv_filename: Optional[str] = None
    # Stored rows themselves (small MVP datasets — file-based, no DB).
    csv_rows: List[Dict[str, Any]] = Field(default_factory=list)


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    elements: Optional[List[CanvasElement]] = None


class ProjectSummary(BaseModel):
    id: str
    name: str
    created_at: datetime
    updated_at: datetime
    has_template: bool
    element_count: int
    csv_row_count: int


class CsvImportResult(BaseModel):
    columns: List[str]
    row_count: int
    preview_rows: List[Dict[str, Any]]
    unmapped_placeholders: List[str] = Field(default_factory=list)
    unused_columns: List[str] = Field(default_factory=list)
    sheet_names: List[str] = Field(default_factory=list)
    selected_sheet: Optional[str] = None


class ExportFormat(str, Enum):
    PDF = "pdf"
    PNG = "png"
    ZIP_PDF = "zip_pdf"
    ZIP_PNG = "zip_png"
    COMBINED_PDF = "combined_pdf"


class GenerateRequest(BaseModel):
    format: ExportFormat = ExportFormat.ZIP_PDF
    filename_field: Optional[str] = None  # CSV column to use for output filenames
    row_indices: Optional[List[int]] = None  # generate subset only (e.g. re-run one row)
    background: bool = False  # when true, run generation in background and return job id immediately


class GenerateJobStatus(BaseModel):
    job_id: str
    status: str  # queued | running | completed | failed
    total: int
    completed: int
    failed: int
    download_path: Optional[str] = None
    errors: List[str] = Field(default_factory=list)


class PreviewRequest(BaseModel):
    row_index: int = 0
