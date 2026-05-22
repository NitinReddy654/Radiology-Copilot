# Radiology Copilot

Radiology Copilot is a full-stack research application for chest X-ray review
workflows. It combines a Next.js dashboard, an Express/Prisma API, and a
FastAPI/PyTorch inference service to demonstrate study upload, multi-label
finding prediction, uncertainty display, Grad-CAM saliency maps, and draft
report generation.

> Safety notice: this repository is for research, education, and portfolio use
> only. It is not a medical device and must not be used for clinical diagnosis,
> treatment, or handling real protected health information.

## Highlights

- End-to-end medical imaging workflow: upload, process, review, report.
- 14-label chest X-ray classification surface with uncertainty bounds.
- Grad-CAM saliency metadata support for visual model inspection.
- Prisma-backed PostgreSQL schema with a committed baseline migration.
- Docker Compose deployment for frontend, backend, database, and ML service.
- CI workflow for backend build/tests, frontend build/tests, and Python syntax.
- Publication hygiene: environment examples, Docker ignore files, license,
  contributing guide, security policy, and no real patient identifiers.

## Architecture

```text
Frontend (Next.js)  ->  Backend API (Express)  ->  ML Service (FastAPI/PyTorch)
        |                       |                           |
        |                       v                           v
        |                 PostgreSQL                  Model artifacts
        v
 Study review UI
```

The backend persists uploaded studies before inference, then runs the ML call
asynchronously and stores predictions, saliency map references, and draft
reports. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for more detail.

## Repository Layout

```text
.
├── frontend/             # Next.js 14 dashboard and study review UI
├── backend/              # Express API, Prisma schema, upload workflow
├── ml_service/           # FastAPI inference service and training code
├── backend/prisma/       # Database schema, seed data, migrations
├── db/                   # Database initialization notes
├── deploy/               # Dockerfiles and Docker Compose stack
├── docs/                 # Architecture notes
├── .github/workflows/    # CI workflow
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE
```

## Tech Stack

| Layer | Tools |
| --- | --- |
| Frontend | Next.js 14, React 18, TypeScript, Chakra UI, TanStack Query |
| Backend | Node.js 20, Express, TypeScript, Prisma, PostgreSQL, Zod, Pino |
| ML service | Python 3.10, FastAPI, PyTorch, MONAI, Transformers, Loguru |
| Deployment | Docker, Docker Compose, NVIDIA CUDA runtime for GPU inference |

## Supported Findings

The model surface supports these chest X-ray findings:

| Finding | Description |
| --- | --- |
| Atelectasis | Lung collapse |
| Cardiomegaly | Enlarged cardiac silhouette |
| Consolidation | Airspace opacity pattern |
| Edema | Pulmonary fluid pattern |
| Effusion | Pleural fluid |
| Emphysema | Hyperinflation or air trapping pattern |
| Fibrosis | Chronic scarring pattern |
| Hernia | Diaphragmatic or hiatal hernia pattern |
| Infiltration | Non-specific lung opacity |
| Mass | Large focal opacity |
| Nodule | Small focal opacity |
| Pleural Thickening | Pleural scarring or thickening |
| Pneumonia | Infection-compatible opacity pattern |
| Pneumothorax | Pleural air |

## Prerequisites

- Node.js 20+
- npm 10+
- Python 3.10
- PostgreSQL 15+ or Docker
- Docker and Docker Compose for containerized deployment
- Optional: NVIDIA GPU with CUDA 11.8 compatible drivers for accelerated ML

## Local Development

Clone your repository and enter the project directory:

```bash
git clone <your-repo-url>
cd Radiology-Copilot
```

Create the database:

```bash
createdb radiology_copilot
```

Start the backend:

```bash
cd backend
npm ci
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Start the ML service:

```bash
cd ml_service
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Start the frontend:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Docker Deployment

```bash
cd deploy
cp .env.example .env
docker compose up --build -d
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npx prisma db seed
```

Default service URLs:

| Service | URL |
| --- | --- |
| Frontend | `http://localhost:3000` |
| Backend API | `http://localhost:3001/api` |
| Backend health | `http://localhost:3001/api/health` |
| ML health | `http://localhost:8000/health` |

## Environment Configuration

Environment values are intentionally represented with example files only:

- `backend/.env.example`
- `frontend/.env.example`
- `ml_service/.env.example`
- `deploy/.env.example`

Do not commit `.env`, `.env.local`, model checkpoints, uploaded studies, DICOM
files, private keys, or logs.

## Quality Gates

Backend:

```bash
npm run backend:build
npm run backend:test
```

Frontend:

```bash
npm run frontend:build
npm run frontend:test
```

ML service:

```bash
npm run python:compile
cd ml_service
pytest tests -v
```

## API Surface

Backend API:

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | GET | API and database health |
| `/api/studies/upload` | POST | Upload a study |
| `/api/studies` | GET | List studies with filters |
| `/api/studies/:id` | GET | Fetch study details |
| `/api/studies/:id/report` | PUT | Update or finalize report |
| `/api/metrics/overview` | GET | Dashboard metrics |
| `/api/metrics/findings` | GET | Finding distribution |
| `/api/metrics/performance` | GET | Inference performance metrics |

ML service:

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/health` | GET | Model and GPU health |
| `/infer` | POST | Inference by file path |
| `/infer/upload` | POST | Direct upload inference |

## Data and Model Notes

The checked-in CSV data is synthetic sample metadata for development and test
flows. Model checkpoints and generated saliency files are excluded from version
control because they are large runtime artifacts and may contain proprietary or
sensitive information in real deployments.

## Development Timeline

This project was developed locally between January and April 2026, then cleaned
up and prepared for public release in May 2026.

## Roadmap

- Replace demo auth with a production identity provider.
- Add background job processing for inference retries and queue visibility.
- Add signed object storage support for uploaded studies and saliency maps.
- Add model registry integration and dataset/version provenance.
- Add deeper frontend component tests and end-to-end smoke tests.

## License

This project is released under the MIT License. See [LICENSE](LICENSE).
