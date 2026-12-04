# MediTrack

One Identity. One History. Connected Healthcare.

Multi-tenant digital medical history platform built on a permanent patient identity (`MUHID`), consent-enforced cross-hospital sharing, versioned digital prescriptions, quarantine-scanned encrypted medical reports, and tamper-evident audit logging.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS (`src/`)
- **Backend**: Node.js (`v26.x`), Express 4, TypeScript (`backend/src/`)
- **Database**: `node:sqlite` (local ACID store with WAL & transactions; repository boundary designed for MongoDB Atlas)
- **Storage**: AES-256-GCM encrypted quarantine/clean file vault (`backend/storage/`)
- **Tests**: Node.js built-in test runner (`node --test`)

## Requirements
- Node.js `>= 22` (tested on `v26.13.1`)

## Environment Setup
1. Copy `.env.example` to `.env` and set secrets for production (`JWT_ACCESS_SECRET`, `ENCRYPTION_KEY`).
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
