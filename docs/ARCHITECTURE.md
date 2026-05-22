# Architecture

Radiology Copilot is a service-oriented medical imaging research application.
The system separates user interaction, workflow persistence, and model
inference into independently deployable components.

## Services

| Service | Path | Runtime | Responsibility |
| --- | --- | --- | --- |
| Frontend | `frontend/` | Next.js | Dashboard, uploads, study review, report editing |
| Backend | `backend/` | Express + Prisma | API gateway, validation, study workflow, persistence |
| ML Service | `ml_service/` | FastAPI + PyTorch | Image preprocessing, inference, uncertainty, saliency, report draft |
| Database | `db/` / Docker | PostgreSQL | Users, studies, predictions, reports, model runs |

## Request Flow

1. A reviewer uploads a DICOM, PNG, or JPEG study from the frontend.
2. The backend validates metadata, stores the file, and creates a `Study`.
3. The backend asynchronously calls the ML service with the stored file path.
4. The ML service returns finding probabilities, uncertainty bounds, saliency
   map references, and a draft report.
5. The backend persists inference outputs and transitions the study status.
6. The frontend presents the study, saliency overlay, and editable draft report.

## Data Model

Core entities are managed with Prisma:

- `User`: application users and roles.
- `Study`: uploaded imaging study metadata and status.
- `FindingPrediction`: model output per finding.
- `SaliencyMap`: Grad-CAM output metadata.
- `Report`: draft and finalized report text.
- `ModelRun`: active model metadata and aggregate inference metrics.

## Reliability Boundaries

- Upload persistence happens before inference so failed model calls do not lose
  the original study.
- Inference is asynchronous from the upload request path.
- Health endpoints exist for the API, database, frontend container, and ML
  service.
- Docker volumes isolate database state, uploaded files, and model artifacts.

## Safety Boundary

The application intentionally uses pseudonymous study identifiers in sample data
and docs. Real patient data, clinical claims, and production diagnostic use are
out of scope for this repository.
