# Contributing

Thank you for taking the time to improve Radiology Copilot. This repository is
organized as three services: a Next.js frontend, an Express API, and a FastAPI
ML service.

## Development Workflow

1. Create a feature branch from `main`.
2. Keep changes focused and include tests for behavior changes.
3. Run the relevant checks before opening a pull request.
4. Update documentation when setup, API behavior, or architecture changes.

## Local Checks

```bash
# Backend
cd backend
npm ci
npm run build
npm test

# Frontend
cd frontend
npm ci
npm run build
npm test

# ML service
cd ml_service
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest tests -v
```

## Pull Request Checklist

- The change is scoped to one clear problem.
- Tests or a clear verification note are included.
- No `.env`, model checkpoint, PHI, or generated build artifact is committed.
- New configuration is represented in the relevant `.env.example` file.
- User-facing docs are updated when behavior changes.

## Medical Safety

This project is for research and educational use only. Do not submit real
patient data, protected health information, or clinical deployment claims.
