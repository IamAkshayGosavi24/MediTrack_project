# PROJECT MEMORY

## Current State
- **Current backend status**: Complete and verified (all 14 unit + integration tests passing, backend/frontend typechecks clean, Vite proxy + Express live smoke-test passing).
- **Current module**: All MVP + Clinical Integration + Supporting modules complete.
- **Current implementation phase**: Production-ready local runtime; ready for cloud adapter deployment when infrastructure credentials are provisioned.

## Completed
- `/docs/` AI context system (14 docs + `MEMORY.md`)
- Core config, redacting structured logger, `node:sqlite` ACID schema & seed (`MT-2026-048192` + 5 hospital tenants + 5 doctors)
- Auth & Identity (`scrypt`, HS256 JWT 15m, SHA-256 rotated refresh tokens via JSON + `meditrack_refresh` `HttpOnly` cookie, TOTP/MFA for non-patients, MUHID registration + duplicate conflict check, credential recovery)
- Synchronous fail-closed Consent Policy Engine (requests, approve/decline, category/record grants, strict record-scoped vs prescription-write separation, immediate revoke/revoke-all, expiry)
- Medical Timeline (cursor pagination, filters, search) & Consent-Gated Doctor Lookup
- Medical Reports (magic-byte check, quarantine vault, outbox scanner worker, AES-256-GCM encryption, 5m signed download tokens resolved by `reportId` or `linkedRecordId`)
- Versioned Digital Prescriptions (transactional v1 + timeline append + hospital count increment + immutable corrections + `Idempotency-Key`)
- Appointments, Emergency SOS (restricted payload + tenant-isolated ack), Hospital Tenant Ops, Admin Governance, Hash-chained Audit Logs
- Frontend live API client (`src/api/meditrackApi.ts`) wired into `MediTrackContext.tsx` & `AuthPortalPage.tsx` with offline fallback and Vite `/api` proxy

## In Progress
- None

## Important Decisions
- `DEC-001`: TypeScript + Express 4 + `tsx` (matches root `package.json`).
- `DEC-002`: `node:sqlite` + encrypted local filesystem vault (`backend/storage/`) behind repository boundaries because local env has no MongoDB/Redis/Docker.
- `DEC-003`: Native HS256 JWT + rotated opaque refresh tokens (`HttpOnly` cookie + JSON) + TOTP/demo MFA (`482910` disabled in `production`).
- `DEC-004`: Synchronous fail-closed consent checks; zero caching of authoritative consent decisions.
- `DEC-005`: SHA-256 hash-chained `audit_logs` + DB `outbox_events` worker.

## Important Constraints
- Knowing `MUHID` alone must NEVER grant clinical record access.
- Record-scoped grants must NEVER authorize general lookup or prescription writes.
- Client-supplied `userId`, `role`, `tenantId` are NEVER trusted over authenticated claims.
- Platform `admin` and `hospital` admins have NO default clinical record access.
- Suspending a hospital tenant immediately blocks all `doctor` and `hospital` tokens for that tenant.

## Known Issues
- None active.

## Next Actions
- Provision cloud adapters (MongoDB Atlas, Redis, AWS S3, SQS) when cloud environment credentials are available.

## Important Files
- `backend/src/app.ts` — Express app composition & DI root
- `backend/src/server.ts` — HTTP server + OutboxWorker startup/shutdown
- `backend/src/routes/index.ts` — All `/api/v1/*` route bindings & RBAC middleware
- `backend/src/services/consent.service.ts` — Fail-closed Consent Policy Engine
- `backend/src/services/report.service.ts` — Quarantine upload, scanner, AES-256-GCM vault, signed URLs
- `backend/src/db/schema.ts` & `backend/src/db/seed.ts` — SQLite schema & initial demo seed
- `backend/tests/integration/api.test.ts` — End-to-end HTTP integration suite
- `src/api/meditrackApi.ts` & `src/context/MediTrackContext.tsx` — Frontend API client & state sync
