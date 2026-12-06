# MediTrack

One Identity. One History. Connected Healthcare.

Multi-tenant digital medical history platform built on a permanent patient identity (`MUHID`), consent-enforced cross-hospital sharing, versioned digital prescriptions, quarantine-scanned encrypted medical reports, and tamper-evident audit logging.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS (`src/`)
- **Backend**: Node.js (`v26.x`), Express 4, TypeScript (`backend/src/`)
- **Database**: MongoDB Atlas via the official Node.js driver, with indexed collections and transactions
- **Storage**: AES-256-GCM encrypted quarantine/clean file vault (`backend/storage/`)
- **Tests**: Node.js built-in test runner (`node --test`)

## Requirements
- Node.js `>= 22` (tested on `v26.13.1`)

## Environment Setup
1. Copy `.env.example` to `.env`, set `MONGODB_URI` and `MONGODB_DB`, and configure production secrets (`JWT_ACCESS_SECRET`, `ENCRYPTION_KEY`).
2. Install dependencies:
   ```bash
   npm install
   ```

## Running Locally
```bash
# Start backend API server (http://localhost:4000)
npm run dev:backend

# Start Vite frontend (http://localhost:3000, proxies /api -> localhost:4000)
npm run dev
```
The backend defaults to a local MongoDB server for development. Multi-document
transactions require a replica set (Atlas provides this). For Atlas, set
`MONGODB_URI` to the connection string from your Atlas cluster. Keep credentials
in `.env` or your hosting provider's secret settings, never in source control.

To seed the demo fixtures once, run `npm run seed`. The command adds demo data
only when the `patients` collection is empty.

To copy an existing SQLite database into an empty MongoDB database, set
`LEGACY_DB_PATH` if needed and run `npm run migrate:sqlite` once. The migration
refuses to merge into collections that already contain documents.

The backend integration tests use `MONGODB_TEST_URI` when set; otherwise they
connect to local MongoDB at `mongodb://127.0.0.1:27017`.

## Testing & Verification
```bash
npm run lint:backend   # TypeScript check for backend
npm run lint           # TypeScript check for frontend
npm run test:backend   # Unit and end-to-end integration tests
npm run build          # Frontend production build
```

## Documentation
All architecture, API contracts, security rules, and operational docs live in [`docs/`](file:///c:/Users/Student/Downloads/untitled/docs/CONTEXT.md):
- [API Contract](file:///c:/Users/Student/Downloads/untitled/docs/API_CONTRACT.md)
- [Architecture](file:///c:/Users/Student/Downloads/untitled/docs/ARCHITECTURE.md)
- [Database Schema](file:///c:/Users/Student/Downloads/untitled/docs/DATABASE.md)
- [Business Rules](file:///c:/Users/Student/Downloads/untitled/docs/BUSINESS_RULES.md)
- [Security](file:///c:/Users/Student/Downloads/untitled/docs/SECURITY.md)
- [Deployment](file:///c:/Users/Student/Downloads/untitled/docs/DEPLOYMENT.md)

## Project Structure
```text
src/            React portals (Patient, Doctor, Hospital, Admin)
backend/
  src/          Express modular monolith (config, routes, controllers, services, repositories, middlewares, jobs, db)
  tests/        Unit and integration test suites
docs/           Persistent AI & developer context documentation
```
