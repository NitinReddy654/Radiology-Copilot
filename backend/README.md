# Backend Service

Express API gateway for Radiology Copilot. The backend owns upload handling,
study workflow state, Prisma persistence, ML service orchestration, metrics,
and report updates.

## Responsibilities

- Validate incoming study metadata and uploaded imaging files.
- Persist study records, predictions, saliency metadata, reports, and model run
  metrics in PostgreSQL.
- Call the ML service asynchronously after upload.
- Expose dashboard, study, report, health, and metrics endpoints.
- Apply security middleware, rate limiting, structured logging, and centralized
  error handling.

## Stack

- Node.js 20
- Express
- TypeScript
- Prisma ORM
- PostgreSQL
- Zod
- Pino
- Jest and Supertest

## Local Setup

```bash
npm ci
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npx prisma db seed
npm run dev
```

The API runs at `http://localhost:4000/api`.

## Environment

Key variables are documented in `.env.example`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signing key for JWT helpers |
| `JWT_EXPIRES_IN` | Default generated token lifetime |
| `ML_SERVICE_URL` | FastAPI ML service URL |
| `CORS_ORIGIN` | Allowed browser origin |
| `STORAGE_PATH` | Local path for uploaded studies |
| `MAX_FILE_SIZE_MB` | Upload size limit |
| `LOG_LEVEL` | Pino log level |

## Commands

```bash
npm run build
npm test
npm run test:coverage
npm run lint
npm run format
npx prisma studio
```

## API Endpoints

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | GET | API and database health |
| `/api/studies/upload` | POST | Upload a study |
| `/api/studies` | GET | List studies |
| `/api/studies/:id` | GET | Fetch study details |
| `/api/studies/:id/report` | PUT | Update/finalize a report |
| `/api/metrics/overview` | GET | Dashboard summary metrics |
| `/api/metrics/findings` | GET | Finding distribution |
| `/api/metrics/performance` | GET | Inference performance |
| `/storage/*` | GET | Serve local study/saliency artifacts |

## Database

The Prisma schema lives in `prisma/schema.prisma`, with the baseline migration
committed under `prisma/migrations`.

Use `npx prisma migrate dev` locally and `npx prisma migrate deploy` in
deployment environments.
