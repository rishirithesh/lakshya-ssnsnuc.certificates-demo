import json
from pathlib import Path
from app.celery_app import celery_app
from app.services import project_store, generation_service
from app.config import GENERATED_DIR
from app.models.schemas import ExportFormat


@celery_app.task(name="app.tasks.generate_job_task")
def generate_job_task(project_id: str, fmt: str, job_id: str, filename_field: str | None, row_indices: list | None):
    try:
        project = project_store.load_project(project_id)
        status = generation_service.run_generation_job(
            project=project,
            fmt=ExportFormat(fmt),
            job_id=job_id,
            filename_field=filename_field,
            row_indices=row_indices,
        )
    except Exception as e:
        status = {
            "job_id": job_id,
            "status": "failed",
            "total": 0,
            "completed": 0,
            "failed": 0,
            "download_path": None,
            "errors": [str(e)],
        }

    # Ensure job dir exists and write status.json
    job_dir = GENERATED_DIR / project_id / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    try:
        if hasattr(status, 'model_dump_json'):
            job_dir.joinpath('status.json').write_text(status.model_dump_json(indent=2), encoding='utf-8')
        else:
            job_dir.joinpath('status.json').write_text(json.dumps(status, indent=2), encoding='utf-8')
    except Exception:
        pass
    return True
