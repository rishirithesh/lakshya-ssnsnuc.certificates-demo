# Celery Integration (backend)

This document explains the Celery setup in the backend and how background
generation is handled.

Configuration
- Broker / backend: Redis (default `redis://redis:6379/0`). Use environment
  variables to override.
- Celery app: `backend/app/celery_app.py` — autodiscovers tasks in `app.tasks`.

Tasks
- `generate_job_task` (in `backend/app/tasks.py`) accepts `project_id`,
  `request_body` and `job_id` and invokes the `generation_service.run_generation_job`
  function to perform rendering and produce artifacts.

Docker Compose
- `docker-compose.yml` contains a `worker` service built from the backend
  image. The worker runs Celery and connects to the `redis` service.

Behavior
- If Celery is available and Redis is reachable, generation requests marked
  for background will be enqueued to the `generation` queue and processed by
  the worker asynchronously.
- If Celery or Redis are unavailable, the backend falls back to an in-process
  background thread to keep demo/demo-local behaviour consistent.

Job status
- Job status JSON is saved to `backend/storage/generated/<project>/<job>/status.json`.
  The `GET /api/projects/{project_id}/generate/{job_id}/status` endpoint reads
  and returns this JSON for polling.
Celery integration
------------------

This project includes optional Celery-based background job support for
generation tasks. To enable:

- Ensure `redis` service is available (Docker Compose provides `redis:` by default).
- Start the worker: `docker compose up --build` will launch a `worker` service that runs Celery.

Environment variables:

- `CELERY_BROKER_URL` default: `redis://redis:6379/0`
- `CELERY_RESULT_BACKEND` default: same as broker

If Redis or Celery are unavailable, the backend will fall back to an
in-process background thread to keep the developer experience simple.
