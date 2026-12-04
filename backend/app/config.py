"""
Central configuration for ssnsnuc.certificates backend.

Deliberately file-based (no database) per MVP scope defined in the PRD:
"Features Deliberately Excluded from MVP" -> No database, no cloud storage.
Everything lives under STORAGE_ROOT as plain files / JSON so the whole
backend can be self-hosted with zero external dependencies.
"""
from pathlib import Path

# Root of the backend package (backend/app/)
APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent

# All persisted data lives here. Mount this as a volume in Docker if you
# want data to survive container restarts.
STORAGE_ROOT = BACKEND_DIR / "storage"

TEMPLATES_DIR = STORAGE_ROOT / "templates"     # uploaded certificate backgrounds
PROJECTS_DIR = STORAGE_ROOT / "projects"       # one JSON file per project (editor config)
GENERATED_DIR = STORAGE_ROOT / "generated"     # output PDFs/PNGs/ZIPs per generation job
UPLOADS_TMP_DIR = STORAGE_ROOT / "tmp"         # scratch space for CSV uploads etc.

FONTS_DIR = BACKEND_DIR / "fonts"
ASSETS_DIR = BACKEND_DIR / "assets"
BRAND_ASSETS_DIR = ASSETS_DIR / "brand"
STARTER_TEMPLATES_DIR = ASSETS_DIR / "starter_templates"
SAMPLE_CSV_PATH = ASSETS_DIR / "sample-participants.csv"

for d in (
    TEMPLATES_DIR,
    PROJECTS_DIR,
    GENERATED_DIR,
    UPLOADS_TMP_DIR,
    FONTS_DIR,
    BRAND_ASSETS_DIR,
    STARTER_TEMPLATES_DIR,
):
    d.mkdir(parents=True, exist_ok=True)

# Limits — generous defaults, tune via env vars in production if needed.
MAX_TEMPLATE_SIZE_MB = 15
MAX_CSV_ROWS = 5000
ALLOWED_TEMPLATE_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "application/pdf",
}

# CORS — the Next.js dev server and same-origin deployments.
CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
