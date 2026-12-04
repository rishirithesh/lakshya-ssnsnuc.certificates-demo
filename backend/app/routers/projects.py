"""
Project CRUD endpoints.

Maps to PRD "1. Create Project" and "Project Save" MVP feature: organizers
create a project (e.g. "AI Workshop 2026"), design it, and it's
auto-persisted as JSON so future edits are easy.
"""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, HTTPException, Response

from app.models.schemas import (
    Project, ProjectCreate, ProjectUpdate, ProjectSummary, CanvasElement,
)
from app.services import project_store

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.post("", response_model=Project, status_code=201)
def create_project(payload: ProjectCreate) -> Project:
    project = Project(name=payload.name)
    project_store.save_project(project)
    return project


@router.post("/demo", response_model=Project, status_code=201)
def create_demo_project() -> Project:
    """Create a complete ready-to-generate SSN Lakshya demo project."""
    from app.config import SAMPLE_CSV_PATH
    from app.routers.templates import apply_starter_template
    from app.services import csv_service

    project = Project(name="AI Workshop 2026 — SSN Lakshya Demo")
    project_store.save_project(project)

    project = apply_starter_template(project.id, "ssn-lakshya-workshop", with_defaults=True)
    if SAMPLE_CSV_PATH.exists():
        raw = SAMPLE_CSV_PATH.read_bytes()
        df, result = csv_service.import_tabular(raw, project.elements, filename="sample-participants.csv")
        project.csv_columns = result.columns
        project.csv_row_count = result.row_count
        project.csv_filename = "sample-participants.csv"
        project.csv_rows = csv_service.rows_to_dicts(df)
        project = project_store.save_project(project)

    return project


@router.get("", response_model=List[ProjectSummary])
def list_projects() -> List[ProjectSummary]:
    return project_store.list_projects()


@router.get("/{project_id}", response_model=Project)
def get_project(project_id: str) -> Project:
    return project_store.load_project(project_id)


@router.patch("/{project_id}", response_model=Project)
def update_project(project_id: str, payload: ProjectUpdate) -> Project:
    project = project_store.load_project(project_id)

    if payload.name is not None:
        if not payload.name.strip():
            raise HTTPException(status_code=400, detail="Project name cannot be empty")
        project.name = payload.name.strip()

    if payload.elements is not None:
        project.elements = payload.elements

    project_store.save_project(project)
    return project


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str) -> Response:
    project_store.delete_project(project_id)
    return Response(status_code=204)


@router.put("/{project_id}/elements", response_model=Project)
def replace_elements(project_id: str, elements: List[CanvasElement]) -> Project:
    """
    Bulk-replace all canvas elements — this is what the drag/drop editor
    calls on save/autosave, since it always has the full current element
    list in memory (simpler and less error-prone than diffing individual
    element moves over the wire).
    """
    project = project_store.load_project(project_id)
    project.elements = elements
    project_store.save_project(project)
    return project


@router.post("/{project_id}/duplicate", response_model=Project, status_code=201)
def duplicate_project(project_id: str) -> Project:
    """Clone a project (template ref + elements + CSV) under a new id —
    handy for reusing last year's certificate design for a new event."""
    source = project_store.load_project(project_id)
    clone = source.model_copy(deep=True)
    clone.id = Project.model_fields["id"].default_factory()
    clone.name = f"{source.name} (copy)"
    from datetime import datetime
    clone.created_at = datetime.utcnow()
    clone.updated_at = datetime.utcnow()
    project_store.save_project(clone)
    return clone
