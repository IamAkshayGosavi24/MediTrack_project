# MediTrack — Architecture Decision Log

## DEC-001
- **Decision**: Implement the backend in TypeScript (`backend/src/`) using Express 4 and `tsx`, matching the existing root `package.json` dependencies (`express`, `dotenv`, `tsx`, `typescript`).
- **Why**: Avoids dependency bloat and shares exact domain type definitions with `src/types/meditrack.ts`.
- **Alternatives considered**: Plain JavaScript (`server.js`), NestJS, or Fastify.
- **Impact**: Fast startup, compile-time type safety across layers, zero extra web framework installs.
- **Date**: 2026-12-04

## DEC-002
- **Decision**: Use Node.js 26 built-in `node:sqlite` for local ACID persistence and an AES-256-GCM local filesystem vault (`backend/storage/`) for quarantine/clean object storage, behind repository and storage interfaces designed to match the MongoDB + S3 + Redis + SQS production architecture.
- **Why**: The local workspace has Node v26.13.1 with no local MongoDB, Redis, or Docker daemon installed. `node:sqlite` provides real relational/JSON persistence and ACID transactions (`BEGIN IMMEDIATE`) with zero external dependencies and instant `:memory:` isolation for automated tests.
- **Alternatives considered**: Requiring external MongoDB Atlas/Docker (blocks local verification and offline tests), or volatile JSON files (lacks transaction guarantees).
- **Impact**: Backend is immediately runnable and testable offline while preserving repository boundaries for MongoDB/S3/Redis adapters in cloud deployment.
- **Date**: 2026-12-04

## DEC-003
- **Decision**: Implement self-contained JWT (`HS256` via `node:crypto`) short-lived access tokens (15m) + SHA-256 hashed rotated refresh tokens + `crypto.scrypt` password hashing + TOTP/demo MFA validation for clinical/admin roles.
- **Why**: Satisfies Architecture Sec 04 (short-lived access tokens, rotated refresh tokens, MFA for `doctor`, `hospital`, `admin`) without external OIDC provider dependencies in local dev.
- **Alternatives considered**: External AWS Cognito/OIDC only (cannot verify locally offline), or opaque sessions without JWT claims.
- **Impact**: Full end-to-end authentication, token rotation, and role/tenant claims verification work locally and in tests.
- **Date**: 2026-12-04

## DEC-004
- **Decision**: Enforce synchronous fail-closed consent checks inside the service/policy layer before any cross-hospital clinical read or document download, never caching authoritative consent decisions.
- **Why**: Architecture Sec 09 & 11 explicitly forbid stale cached consent decisions and require failing closed if consent cannot be verified.
- **Alternatives considered**: Caching consent grants in memory/Redis with TTL.
- **Impact**: Revoked or expired grants take effect immediately on the very next API request.
- **Date**: 2026-12-04

## DEC-005
- **Decision**: Implement SHA-256 hash-chained append-only `audit_logs` plus a DB-backed `outbox_events` table processed by an in-process worker with bounded retries and DLQ status.
- **Why**: Satisfies Architecture Sec 10 (transactional outbox + idempotent workers + DLQ) and Sec 11 (tamper-evident audit records) within the modular monolith.
- **Alternatives considered**: Unchained log table or external SQS only.
- **Impact**: Audit tampering is programmatically detectable (`verifyAuditChain()`), and report scanning/notifications execute outside the synchronous API write transaction.
- **Date**: 2026-12-04

## DEC-006
- **Decision**: Preserve frontend field conventions (`muhid`, `tenantId`, `dateDisplay`, `isoDate`, `verificationStatus`, `allowedCategories`, etc.) in `/api/v1/` responses wrapped in `{ success: true, data }`.
- **Why**: Ensures seamless compatibility with the existing AI Studio React frontend (`src/types/meditrack.ts` and `MediTrackContext.tsx`).
- **Alternatives considered**: Renaming fields to `snake_case` or inventing incompatible DTOs.
- **Impact**: Minimal friction for frontend integration; consistent REST responses across all endpoints.
- **Date**: 2026-12-04
