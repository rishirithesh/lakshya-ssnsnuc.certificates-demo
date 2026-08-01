# Deployment

Three supported paths, from simplest to most flexible.

## 1. Docker Compose (recommended for self-hosting)

```bash
docker compose up --build -d
```

This builds both images and starts them with a shared named volume
(`certs_storage`) mounted into the backend at `/app/storage`. The frontend
talks to the backend over the Docker-internal network (`http://backend:8000`)
via the `NEXT_PUBLIC_API_URL` environment variable set in
`docker-compose.yml` — nothing needs to be exposed publicly except whichever
port(s) you choose to publish.

To put this behind your own domain, put a reverse proxy (Caddy, nginx,
Traefik) in front of port 3000 (and optionally 8000 if you want direct API
access) and terminate TLS there. There is no built-in authentication (see
the Security notes in the root README) — add your own access control at
this layer if the deployment is publicly reachable.

**Backups:** the entire application state is the `certs_storage` volume.
`docker run --rm -v ssnsnuc-certificates_certs_storage:/data -v $(pwd):/backup alpine tar czf /backup/backup.tar.gz /data`
is enough.

## 2. Free-tier split hosting (Vercel + Render)

Matches the PRD's suggested zero-cost deployment target.

**Backend on Render:**
1. New Web Service → point at `backend/` as the root directory.
2. Build command: `pip install -r requirements.txt`
3. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Add a persistent disk mounted at `/opt/render/project/src/storage` (Render's
   free tier has ephemeral disk otherwise — generated certificates and
   uploaded templates will not survive a redeploy without this).

**Frontend on Vercel:**
1. Import the repo, set the root directory to `frontend/`.
2. Set the environment variable `NEXT_PUBLIC_API_URL` to your Render backend's
   URL (e.g. `https://your-app.onrender.com`).
3. Deploy — Vercel auto-detects Next.js.

Note the free tiers of both platforms spin down on inactivity, so the first
request after idle time will be slow (Render's cold start is the more
noticeable of the two).

## 3. Bare metal / VM (no Docker)

Follow the "Manual setup" steps in the root README on the target machine,
then run both processes under a supervisor:

```bash
# backend
uvicorn app.main:app --host 0.0.0.0 --port 8000

# frontend (after `npm run build`)
npm run start
```

Use `systemd`, `pm2`, or `supervisord` to keep both alive across reboots,
and a reverse proxy in front for TLS + routing `/api` and `/static` to the
backend port if you're not using the Next.js rewrite proxy (i.e. serving
frontend and backend on different origins).

## Scaling notes

Bulk generation is synchronous per request (see `docs/ARCHITECTURE.md`) —
acceptable for the "hundreds to a few thousand" certificates per batch this
tool targets, since Pillow rendering is fast (well under a second per
certificate for typical designs) and the whole batch completes within a
single HTTP request/response cycle. If you routinely generate tens of
thousands of certificates in one batch, consider fronting the `/generate`
endpoint with a background task queue (Celery, RQ, or FastAPI's
`BackgroundTasks` plus a job-status poll) — the `GenerateJobStatus` response
shape already anticipates this by returning a `job_id`, even though the
current implementation resolves it synchronously.
