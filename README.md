# ssnsnuc.certificates

Open-source bulk certificate generation platform (editor + renderer).

This repository contains a Next.js frontend and a FastAPI backend that
let you design certificate templates, upload participant CSVs, and
generate per-participant certificates (PNG or PDF) in bulk. A Celery
worker + Redis are optional for background generation.

Quick Start (Docker Compose)

- Build and start everything (frontend, backend, Redis, Celery worker):

```bash
docker compose -f ssnsnuc-certificates/docker-compose.yml up --build
```

- Frontend: http://localhost:3000
- Backend docs (FastAPI): http://localhost:8000/docs

Development

Backend
- Python 3.12 recommended
- Install deps and run dev server:

```bash
cd backend
python -m venv .venv
source .venv/Scripts/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend

```bash
cd frontend
npm ci
npm run dev
```

Background jobs (Celery)

- Docker Compose launches a `redis` service and a `worker` service that runs
  Celery with the app's tasks. Celery is optional: when not available the
  backend falls back to an in-process thread for background generation.

Files & storage
- `backend/storage/` — persisted templates, projects, generated output, tmp
- `backend/app/` — backend source (routers, services, render engine)
- `frontend/` — Next.js app

API (important endpoints)
- `POST /api/projects` — create project
- `POST /api/projects/{id}/template` — upload template image/pdf
- `POST /api/projects/{id}/csv` — upload participants CSV
- `GET /api/projects/{id}/preview/{row_index}` — preview a single row (PNG)
- `POST /api/projects/{id}/generate` — start generation (supports `background` flag)
- `GET /api/projects/{id}/generate/{job_id}/status` — poll job status
- `GET /api/projects/{id}/generate/{job_id}/download` — download ZIP result

Testing / Smoke test

- A smoke test is provided at `backend/smoke_test.py`. It creates a project,
  uploads the sample template and CSV, fetches a preview and generates a ZIP.
  Running it after starting the backend populates `smoke_preview.png` and
  `smoke_output.zip` in the `backend` folder.

Project status & roadmap
- See PROJECT_STATUS.md for a detailed overview of implemented features,
  current status, and suggested next steps.

Contributing
- See `CONTRIBUTING.md` for contribution guidelines.

License
- MIT (see LICENSE)
# ssnsnuc.certificates

**Open-source bulk certificate generation.** Design a certificate once, upload a participant list, generate hundreds of certificates in one click.

Built for college clubs, student chapters (IEEE / ACM / GDSC / CSI), symposium committees, NSS/NCC/Rotaract units, and any organizer who's ever spent an evening hand-editing the same certificate in Canva a hundred times.

See the full Product Requirements and Design in [docs/PRD.md](docs/PRD.md#L1).

- No paid software required
- No accounts, no database, no cloud lock-in
- Self-hostable in one command
- MIT licensed, forever free

---

## How it works

1. **Create a project** — e.g. "AI Workshop 2026"
2. **Upload a certificate template** — PNG, JPG, or PDF background
3. **Place fields visually** — drag, resize, and rotate text, images, signatures, and logos directly on the template
4. **Insert placeholders** — `{{name}}`, `{{event}}`, `{{position}}`, or anything else your data has
5. **Import a CSV** — column headers map to placeholders automatically
6. **Preview** — step through participants to check formatting before committing
7. **Generate** — every certificate rendered and zipped in one click, ready to download

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS |
| Canvas editor | React Konva |
| State | Zustand |
| Backend | FastAPI (Python) |
| Rendering | Pillow (compositing) + ReportLab (PDF) + PyMuPDF (PDF template import) |
| Data import | pandas |
| Storage | Flat files / JSON — **no database** |
| Deployment | Docker Compose, or Vercel (frontend) + Render (backend) on free tiers |

No paid infrastructure is required at any point.

---

## Quick start (Docker)

The fastest way to run the whole stack locally or on a self-hosted server:

```bash
git clone <this-repo>
cd ssnsnuc-certificates
docker compose up --build
```

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API docs (Swagger): [http://localhost:8000/docs](http://localhost:8000/docs)

Data (projects, templates, generated certificates) persists in a Docker named volume (`certs_storage`) across restarts. To reset everything: `docker compose down -v`.

---

## Manual setup (development)

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The API is now at `http://localhost:8000` (docs at `/docs`). Uploaded templates, project JSON, and generated certificates are written under `backend/storage/`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app is now at `http://localhost:3000`. `next.config.js` proxies `/api/*` and `/static/*` to the backend (default `http://localhost:8000`, override with `NEXT_PUBLIC_API_URL` — see `.env.local.example`).

---

## Try it with the sample data

This repo ships a ready-to-use example:

- `templates/sample-certificate.png` — a certificate background with an open field for the name
- `sample-data/participants.csv` — six example participants with `Name`, `Event`, `Position`, `Department`, `Date` columns

Create a project, upload the sample template, add a text field with `{{name}}` (and any others you like), import the sample CSV, and generate — you should get six certificates in about the time it takes to read this sentence.

---

## Project structure

```
ssnsnuc-certificates/
├── frontend/            Next.js app (editor, dashboard, preview, generate UI)
│   ├── app/              routes: dashboard (/) and editor (/projects/[id])
│   ├── components/       editor canvas, panels, dialogs, UI primitives
│   └── lib/               API client, TypeScript types, Zustand store
├── backend/              FastAPI service
│   ├── app/routers/       projects, templates, csv, generation endpoints
│   ├── app/services/      render engine, CSV import, bulk generation, storage
│   ├── app/models/        Pydantic schemas
│   ├── fonts/              bundled DejaVu fonts (no system-font dependency)
│   └── storage/            runtime data — projects, templates, generated ZIPs
├── templates/             example certificate template(s)
├── sample-data/           example CSV(s)
├── docs/                  architecture and deployment notes
├── examples/               example API usage script
└── docker-compose.yml
```

---

## API overview

Full interactive reference is auto-generated at `/docs` once the backend is running. Core endpoints:

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/projects` | Create a project |
| `GET` | `/api/projects` | List projects |
| `PUT` | `/api/projects/{id}/elements` | Save canvas element layout |
| `POST` | `/api/projects/{id}/template` | Upload certificate background (PNG/JPG/PDF) |
| `POST` | `/api/projects/{id}/csv` | Import participant CSV |
| `GET` | `/api/projects/{id}/preview/{row}` | Render a live preview for one participant |
| `POST` | `/api/projects/{id}/generate` | Run bulk generation, returns a job status |
| `GET` | `/api/projects/{id}/generate/{job_id}/download` | Download the resulting ZIP |

See `examples/api_walkthrough.sh` for a full end-to-end example using `curl`.

---

## Configuration

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | frontend | `http://localhost:8000` | Backend address used by the Next.js rewrite proxy (server-side only — never shipped to the browser bundle) |

The backend currently reads no required environment variables; storage paths and limits are set in `backend/app/config.py`.

---

## What's intentionally not in the MVP

Per the project's design philosophy — solve bulk certificate generation exceptionally well, avoid becoming a general-purpose design tool — the first release deliberately excludes user accounts, a database, cloud storage, email delivery, QR verification, analytics, team collaboration, AI features, and a template marketplace. These can be layered on without changing the core architecture; see the roadmap below.

## Roadmap

- QR code generation and a public certificate verification portal
- Multiple signatures per certificate
- Custom font uploads
- Conditional fields
- Google Sheets import
- Email delivery
- Public template library
- REST API keys + CLI for automation
- Multi-language support

---

## Security notes

- The frontend targets **Next.js 16 (Active LTS) and React 19.2** rather than the still-common Next 14 pattern — Next 14 reached end-of-life in October 2025 and its final releases carry critical (CVSS 10.0) RCE-class advisories in the App Router/RSC layer. If you fork this project, keep `next` on a currently-patched release.
- Fonts are self-hosted via `@fontsource` packages rather than `next/font/google`, so the production build has no build-time dependency on reaching Google's CDN — useful if you're building in a restricted-egress CI environment.
- `npm audit` may still report a handful of high-severity advisories nested *inside* `next` and `eslint-config-next`'s own bundled sub-dependencies (e.g. their internal `postcss`/`sharp`/lint-tooling copies). These are upstream packaging issues in the current recommended LTS release, not something a downstream `package.json` can override without a harmful downgrade. Run `npm audit` periodically and update `next` when new patch releases ship.
- There is no authentication in the MVP by design (see PRD scope above). If you deploy this somewhere publicly reachable, put it behind your own access control (a reverse proxy with basic auth, a VPN, campus network restriction, etc.) — anyone who can reach the backend can create projects and generate certificates.

---

## Contributing

Issues and PRs welcome. The project intentionally stays small in scope — before adding a feature, check whether it fits "bulk certificate generation, simple and fast" or belongs on the roadmap as an optional add-on instead.

## License

MIT — see [LICENSE](LICENSE). No watermarks, no certificate limits, no mandatory accounts, no proprietary lock-in, ever.
