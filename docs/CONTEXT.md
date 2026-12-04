# MediTrack — Project Context

- **Project Name**: MediTrack
- **Purpose**: Centralized, multi-tenant digital medical history platform preserving a patient's lifetime records under one permanent MediTrack Unique Health ID (`MUHID`), with patient-controlled consent across hospitals.
- **Target Users**:
  - `patient`: Global identity; uploads reports, views timeline/prescriptions, manages consent, books appointments, dispatches Emergency SOS.
  - `doctor`: Verified tenant clinician; requests patient consent, inspects authorized cross-hospital history, writes diagnoses and versioned digital prescriptions.
  - `hospital`: Tenant operator; manages clinician roster invitations, monitors tenant metrics, acknowledges incoming Emergency SOS payloads.
  - `admin`: Platform SecOps; verifies doctors, approves/suspends hospital tenants, monitors tamper-evident security & consent audit logs (no default clinical record access).
- **Core Modules**:
  1. `auth` (Login, token refresh, MFA verification, account recovery)
  2. `patients` (MUHID generation, duplicate detection, Digital Health Card, ABHA linkage flag)
  3. `tenants` & `doctors` (Hospital onboarding, status lifecycle, doctor roster & credential verification)
  4. `consents` (Consent requests, approval/decline, record/category-scoped grants, expiry, revocation)
  5. `records` (Unified chronological timeline, consent-enforced cross-hospital queries)
  6. `reports` (Quarantine upload, magic-byte/malware scan worker, AES-256-GCM encrypted storage, signed 5m download URLs)
  7. `prescriptions` (Versioned clinical prescriptions atomically updating timeline & hospital verified count)
  8. `appointments` (Clinician search, booking, cancellation)
  9. `sos` (Audited Emergency SOS dispatch with restricted payload & hospital acknowledgement)
  10. `audit` & `outbox` (Hash-chained tamper-evident audit log & async notification/scan outbox)
- **Technology Stack**:
  - Frontend: React 19, TypeScript, Vite, Tailwind CSS (`src/`)
  - Backend: Node.js (`v26.x`), Express 4, TypeScript (`backend/src/`)
  - Database (Local/Default): `node:sqlite` (ACID transactions, zero external daemon); Cloud target: MongoDB Atlas + Redis
  - Storage: AES-256-GCM encrypted local quarantine/clean vault (`backend/storage/`) with AWS S3 adapter boundary
  - Testing: `node:test` + `node:assert/strict`
- **Backend Architecture**: Modular monolith (`Routes -> Controllers -> Services -> Repositories -> Database`) with explicit tenant isolation, synchronous consent enforcement, transactional outbox, and centralized error handling.
- **Authentication & Authorization Strategy**: Short-lived JWT access tokens + rotated refresh tokens, `scrypt` password hashing, mandatory 6-digit TOTP MFA for `doctor`/`hospital`/`admin`, RBAC + verified `tenantId` membership + patient consent policy engine (deny by default).
- **Current Implementation Status**: Core backend modular monolith, security middleware, database schema/seed, encrypted report vault, outbox worker, and unit/integration tests implemented and passing.
- **Current Development Phase**: Phase 1–3 complete on backend; ready for frontend live API wiring or cloud infrastructure adapter binding.
- **Important Constraints**:
  - Knowing a patient's MUHID alone must NEVER grant clinical record access.
  - Client-supplied `userId`, `role`, or `tenantId` must NEVER be trusted over authenticated identity claims.
  - Hospital-specific organizational data is strictly tenant-isolated; cross-hospital clinical sharing requires active, non-expired, non-revoked patient consent matching category/record scope.
  - Platform admins and hospital admins have NO unrestricted clinical record access by default.
