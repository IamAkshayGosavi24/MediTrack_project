# MediTrack — Security Specification

## 1. Authentication & Token Handling
- **Password Hashing**: `crypto.scryptSync` with 16-byte random salt (`scrypt$<salt>$<hash>`), timing-safe comparison (`crypto.timingSafeEqual`).
- **Access Tokens**: Short-lived HMAC-SHA256 JWT (`15m` TTL default) containing `sub`, `role`, `tenantId`, `muhid`, `doctorId`, `jti`, `iat`, `exp`.
- **Refresh Tokens**: Cryptographically random 32-byte opaque token, stored SHA-256 hashed in `sessions`; rotated on every `/auth/refresh` call; old token revoked immediately.
- **MFA Enforcement**: `doctor`, `hospital`, and `admin` roles require valid 6-digit TOTP (RFC 6238 HMAC-SHA1) or configured verification secret.
- **Account Status**: `Suspended` users or `Suspended` hospital tenants are blocked at authentication and token verification.

## 2. Authorization & Multi-Tenant Isolation
- **Deny by Default**: Every `/api/v1/*` route (except `/health` and public `/auth/*`) requires `authenticate` + explicit `authorizeRoles(...)`.
- **Identity Integrity**: Never trust client-supplied `userId`, `role`, `patientMuhid`, or `tenantId` when authenticated claims provide them.
- **Object-Level & Tenant-Level Checks**:
  - Patients can only read/mutate resources matching `req.user.muhid`.
  - Doctors can only read/write patient clinical data when verified (`Active` status + `Active` tenant) AND possessing an active, non-expired `ConsentGrant` for that `patientMuhid` and `req.user.tenantId`.
  - Hospital operators can only view/modify doctors and SOS events matching `req.user.tenantId`.
  - Platform admins cannot access `/records`, `/reports`, or `/prescriptions` clinical content.

## 3. Data & File Security
- **Encryption at Rest (Vault)**: Uploaded report payloads are encrypted using AES-256-GCM (`ENCRYPTION_KEY` 32-byte key) with unique 12-byte IV and auth tag before persisting to `quarantine/` or `clean/`.
- **Upload Security**: Allowlist `.pdf`, `.jpg`, `.jpeg`, `.png` (MIME + extension + magic-byte signature validation), 10 MB size cap, sanitized filenames, quarantine-first flow.
- **Expiring Download Tokens**: HMAC-signed 5-minute scoped tokens bound to `(reportId, actorUserId, exp)`.

## 4. Transport, Headers & Abuse Protection
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site`, `Content-Security-Policy` on API responses, `Strict-Transport-Security` in production.
- **CORS**: Restricted to configured `CORS_ORIGIN` allowlist (default `http://localhost:3000`).
- **Rate Limiting**: Sliding-window per-IP rate limiting (stricter limits on `/auth/login`, `/auth/recover`, `/sos`).
- **Injection Prevention**: Parameterized SQLite prepared statements everywhere; strict input validation; no raw string interpolation in queries.
- **No Secret/PII Leakage**: Never log or return `passwordHash`, JWT secrets, `mfaSecret`, encryption keys, or stack traces in production.
