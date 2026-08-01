# Contributing to ssnsnuc.certificates

Thanks for wanting to contribute! This project follows a simple workflow to keep the codebase approachable.

Getting started

- Install backend dependencies: `pip install -r backend/requirements.txt`
- Install frontend dependencies: `npm ci --prefix frontend`
- Run both services locally via Docker Compose: `docker compose up --build`
- Or run locally during development:

```bash
# Backend
cd backend
python -m uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend
npm run dev
```

Testing

- Run backend tests: `pytest -q` from `backend/`
- CI is configured in `.github/workflows/ci.yml` to run tests and build the frontend.

Code style

- Follow existing project conventions (TypeScript + Tailwind for frontend, FastAPI + Pydantic for backend).

Pull requests

- Fork the repo, create a feature branch, open a PR against `main`.
- Ensure tests pass and include a short description of what you changed and why.

Thank you!
