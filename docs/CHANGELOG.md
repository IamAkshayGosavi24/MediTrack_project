# MediTrack — Changelog

## [2026-12-04]
### Added
- Created AI Context System under `/docs/` (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Implemented modular backend under `backend/src/` using Express 4, TypeScript, `node:sqlite`, and AES-256-GCM encrypted file vault (`quarantine/` -> `clean/`).
- Implemented authentication, `scrypt` password hashing, JWT access + rotated refresh tokens, TOTP MFA verification, permanent MUHID registration with duplicate conflict detection, and account recovery.
- Implemented synchronous fail-closed Consent Policy Engine, consent-gated cross-hospital doctor lookup, versioned transactional digital prescriptions, quarantine report scanning worker + signed 5-minute downloads, appointments, Emergency SOS, hospital tenant operations, admin governance, and SHA-256 hash-chained audit logs.
- Added `/docs/MEMORY.md` for persistent session handoff.
- Added `meditrack_refresh` `HttpOnly` cookie rotation/clear in `AuthController`, cursor pagination (`limit`/`cursor`/`nextCursor`) on `GET /api/v1/records`, `linkedRecordId` resolution on report download tokens, and strict record-scoped consent separation for prescription writes.
- Added frontend API client (`src/api/meditrackApi.ts`) and wired `MediTrackContext.tsx` and `AuthPortalPage.tsx` to live `/api/v1/*` endpoints with offline fallback.
- Added unit and end-to-end HTTP integration tests under `backend/tests/`.
- Added `/api` Vite dev proxy in `vite.config.ts` and backend npm scripts in `package.json`.

### Changed
- Updated `.env.example` and `.gitignore` for backend runtime configuration and local DB/vault exclusions.
