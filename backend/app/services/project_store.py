"""
File-based persistence for Projects.

No database per MVP scope — each project is one JSON file at
storage/projects/<id>.json. This is deliberately simple: it is fast enough
for the target scale (a few hundred projects per self-hosted deployment)
and means the whole backend can be backed up by copying a folder.
"""
from __future__ import annotations

import json
import shutil
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import HTTPException

from app.config import PROJECTS_DIR, TEMPLATES_DIR, GENERATED_DIR, UPLOADS_TMP_DIR
from app.models.schemas import Project, ProjectSummary


def _project_path(project_id: str) -> Path:
    # Defensive: prevent path traversal via crafted IDs.
    safe_id = "".join(c for c in project_id if c.isalnum())
    if not safe_id or safe_id != project_id:
        raise HTTPException(status_code=400, detail="Invalid project id")
    return PROJECTS_DIR / f"{safe_id}.json"


def save_project(project: Project) -> Project:
    project.updated_at = datetime.utcnow()
    path = _project_path(project.id)
    path.write_text(project.model_dump_json(indent=2), encoding="utf-8")
    return project


def load_project(project_id: str) -> Project:
    path = _project_path(project_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return Project.model_validate(data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Corrupted project file: {e}")


def delete_project(project_id: str) -> None:
    path = _project_path(project_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    path.unlink()
    shutil.rmtree(TEMPLATES_DIR / project_id, ignore_errors=True)
    shutil.rmtree(GENERATED_DIR / project_id, ignore_errors=True)
    for tmp_file in UPLOADS_TMP_DIR.glob(f"{project_id}.*"):
        tmp_file.unlink(missing_ok=True)


def list_projects() -> List[ProjectSummary]:
    summaries = []
    for path in sorted(PROJECTS_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            proj = Project.model_validate(data)
            summaries.append(
                ProjectSummary(
                    id=proj.id,
                    name=proj.name,
                    created_at=proj.created_at,
                    updated_at=proj.updated_at,
                    has_template=proj.template is not None,
                    element_count=len(proj.elements),
                    csv_row_count=proj.csv_row_count,
                )
            )
        except Exception:
            # Skip corrupted files rather than failing the whole list.
            continue
    return summaries


def project_exists(project_id: str) -> bool:
    return _project_path(project_id).exists()
