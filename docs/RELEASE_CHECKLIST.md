Release checklist
=================

Minimal release checklist for ssnsnuc.certificates:

- [ ] Run backend tests: `pytest -q` (located under `backend/tests`)
- [ ] Build frontend: `npm ci --prefix frontend` then `npm run build --prefix frontend`
- [ ] Confirm Docker compose brings services up: `docker compose up --build`
- [ ] Verify sample flow: create project, upload template, import CSV, preview, generate ZIP
- [ ] Update `CHANGELOG.md` with user-facing changes
- [ ] Tag a release (e.g. `v0.1.0`) and push
- [ ] Create GitHub release notes pointing to `docs/PRD.md` and `docs/RELEASE_CHECKLIST.md`
