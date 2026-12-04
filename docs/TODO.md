# MediTrack — Implementation TODO

- [x] Inspect PRD, Architecture PDF, and AI Studio frontend
- [x] Create `/docs` AI Context System and `MEMORY.md`
- [x] Backend configuration, logger, crypto, error handling, and SQLite schema + seed
- [x] Auth & Identity module (login, `HttpOnly` cookie + JSON refresh rotation, logout, patient registration + duplicate check, recovery, MFA)
- [x] Tenant & Admin module (hospital onboarding/status + immediate suspension enforcement, doctor roster/invite/verification)
- [x] Consent & Policy Engine (requests, approve/decline, category & record grants, strict write-scope check, revoke/revoke-all, expiry)
- [x] Medical Timeline & Doctor Lookup module (cursor pagination, consent-gated cross-hospital history)
- [x] Medical Reports module (quarantine upload, magic-byte scan worker, AES-256-GCM encryption, signed 5m download via `reportId` or `linkedRecordId`)
- [x] Digital Prescriptions module (transactional v1 + timeline append + immutable correction versions + `Idempotency-Key`)
- [x] Appointments & Emergency SOS module (directory, booking, cancel, SOS dispatch & tenant acknowledgement)
- [x] Tamper-evident Audit Log & Outbox Worker
- [x] Frontend API client (`src/api/meditrackApi.ts`) & Vite `/api` proxy verification
- [x] Unit & Integration test suite (`node:test`)
- [!] Cloud infrastructure adapters (MongoDB Atlas, Redis, AWS S3, SQS) — waiting for cloud environment & credentials
