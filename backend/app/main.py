"""
ssnsnuc.certificates — FastAPI backend entrypoint.

Run locally:
    uvicorn app.main:app --reload --port 8000

Docs available at /docs (Swagger) once running.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import CORS_ORIGINS, TEMPLATES_DIR, BRAND_ASSETS_DIR, STARTER_TEMPLATES_DIR
from app.routers import projects, templates, csv_upload, generation

app = FastAPI(
    title="ssnsnuc.certificates API",
    description="Open-source bulk certificate generation platform backend.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded templates/assets directly so the frontend editor can render
# the certificate background as a plain <img> without a dedicated endpoint.
app.mount("/static/templates", StaticFiles(directory=str(TEMPLATES_DIR)), name="templates")
app.mount("/static/brand", StaticFiles(directory=str(BRAND_ASSETS_DIR)), name="brand")
app.mount("/static/starters", StaticFiles(directory=str(STARTER_TEMPLATES_DIR)), name="starters")

app.include_router(projects.router)
app.include_router(templates.router)
app.include_router(csv_upload.router)
app.include_router(generation.router)


@app.get("/api/health")
def health_check() -> dict:
    return {"status": "ok", "service": "ssnsnuc.certificates"}


@app.get("/")
def root() -> dict:
    return {
        "message": "ssnsnuc.certificates API",
        "docs": "/docs",
        "health": "/api/health",
    }
