# Frontend

Next.js dashboard for Radiology Copilot study upload, monitoring, image review,
finding inspection, saliency display, and report editing.

## Stack

- Next.js 14 App Router
- React 18
- TypeScript
- Chakra UI
- TanStack Query
- Axios
- Jest and Testing Library

## Local Setup

```bash
npm ci
cp .env.example .env.local
npm run dev
```

The application runs at `http://localhost:3000`.

## Environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Backend API base URL, including `/api` |
| `NEXT_PUBLIC_STORAGE_URL` | Backend storage URL for rendered assets |
| `NEXT_PUBLIC_APP_NAME` | Display name |
| `NEXT_PUBLIC_APP_VERSION` | Display version |

## Source Layout

```text
src/
├── app/                 # App Router pages and providers
├── components/          # Layout, study, viewer, and shared components
├── hooks/               # TanStack Query hooks
├── lib/                 # API clients and utilities
└── theme/               # Chakra theme configuration
```

## Commands

```bash
npm run build
npm test
npm run test:coverage
npm run lint
npm run format
```

## Notes

This frontend assumes the backend provides development demo authentication when
`NODE_ENV=development`. Production auth should be implemented before any
real-world deployment.
