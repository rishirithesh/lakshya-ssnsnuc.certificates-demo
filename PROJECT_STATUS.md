# Project Technical Status — ssnsnuc-certificates

This document summarizes what has been implemented, current runtime
behaviour, verification status, and recommended next steps.

Summary
- Frontend: Next.js app for editing and generating certificates.
- Backend: FastAPI app offering project/template/csv management, preview,
  and generation endpoints.
- Background processing: Celery integration added with Redis broker and
  a Celery `worker` service in Docker Compose. Backend falls back to an
  in-process thread if Celery is unavailable.
- Storage: filesystem-based under `backend/storage/` with structured
  subfolders for `templates`, `projects`, `generated`, and `tmp`.

Implemented Features (Technical)

- Core API endpoints
  - `POST /api/projects` — create ephemeral project metadata
  - `POST /api/projects/{id}/template` — upload template image/PDF
  - `POST /api/projects/{id}/csv` — upload participants CSV
  - `GET /api/projects/{id}/preview/{row}` — render a single-row preview
  - `POST /api/projects/{id}/generate` — start generation (sync or background)
  - `GET /api/projects/{id}/generate/{job_id}/status` — poll JSON job status
  - `GET /api/projects/{id}/generate/{job_id}/download` — download ZIP result

- Rendering stack
  - `render_engine` produces PNG/PDF outputs using Pillow/ReportLab/PyMuPDF
  - `generation_service` orchestrates rows -> render -> save -> zip

- Background job queue
  - Added `backend/app/celery_app.py` (Celery instance, env-configured broker)
  - Added `backend/app/tasks.py` with `generate_job_task` routed to `generation` queue
  - `docker-compose.yml` includes `redis` and `worker` services
  - Worker runs Celery and is limited to `--concurrency=1 --without-gossip --without-mingle`
    to reduce memory and gossip overhead for constrained hosts

- Developer tooling
  - `backend/smoke_test.py` exercises full E2E flow and writes `smoke_preview.png` and `smoke_output.zip`

Verification Status

- Docker Compose: successfully builds and runs `backend`, `frontend`, `redis`, `worker`.
- Celery: worker connects to Redis, listens on `generation` queue and executes tasks.
- Smoke test: ran locally against `http://127.0.0.1:8000` and produced a valid ZIP (files: `smoke_preview.png`, `smoke_output.zip`).

Known Issues & Constraints

- File-based status persistence: job status is saved to `storage/generated/<project>/<job>/status.json`.
  This is simple and works for the current demo, but is not robust for multi-node setups.
- Memory usage: Celery workers can be memory-hungry; the worker image runs with concurrency=1 and gossip disabled.
- Security & multi-tenancy: no authentication; uploaded files are trusted; not suitable for untrusted/public deployments without adding auth, validation, and quota limits.

Recommended Next Steps (prioritized)

1. Persist job metadata and status in a small DB (SQLite/Postgres) instead of JSON files.
2. Add authentication (JWT or OAuth) and per-project access control.
3. Add CI smoke tests to run the smoke test in a CI job using a test Redis instance.
4. Harden worker container: non-root user, resource limits, healthchecks.
5. Add metrics/monitoring for Celery (flower, Prometheus exporters) and Redis.

Files Changed / Added

- Added: `README.md`, `PROJECT_STATUS.md`, `backend/app/celery_app.py`, `backend/app/tasks.py`, `backend/docs/CELERY.md`
- Modified: `backend/app/services/generation_service.py`, `backend/app/routers/generation.py`, `frontend/next.config.js`, `docker-compose.yml`

Contact / Maintainers

- Repo owner: (local workspace). For questions, open an issue or contact the maintainer.
