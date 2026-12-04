# MediTrack — Testing Strategy

## Framework
- Built-in Node.js test runner (`node --import tsx --test backend/tests/**/*.test.ts`).
- Isolated in-memory SQLite (`:memory:`) + temporary storage directory per test suite for fast, deterministic execution.

## Priority Coverage Areas
1. **Authentication & MFA**:
   - Patient login without MFA succeeds; doctor/hospital/admin login without valid MFA fails (`401 MFA_REQUIRED`).
   - Invalid password fails (`401`); refresh token rotation invalidates prior refresh token; suspended user blocked (`403`).
2. **Patient Identity & Duplicate Detection**:
   - Registration generates unique `MT-2026-XXXXXX` MUHID.
   - Duplicate email or `(name + dob)` returns `409 DUPLICATE_IDENTITY_CONFLICT` without auto-merging.
   - Account recovery preserves MUHID.
3. **Consent Policy Gate & Cross-Hospital Sharing**:
   - Doctor lookup with MUHID alone returns `consentActive: false` and `records: []`.
   - Doctor requests consent -> Patient approves -> Doctor retrieves permitted categories only.
   - Revoking grant or expired grant immediately blocks subsequent doctor reads (`403` / `consentActive: false`).
   - Record-level grant restricts doctor access strictly to that single `recordId`.
4. **Tenant Isolation & RBAC**:
   - Hospital A cannot acknowledge Hospital B's SOS or view Hospital B's doctors.
   - Platform Admin cannot call clinical timeline/report/prescription endpoints (`403 FORBIDDEN`).
   - Patient cannot approve another patient's consent request (`403`).
5. **Prescriptions & Transactional Integrity**:
   - Unverified/suspended doctor cannot write prescriptions (`403`).
   - Verified doctor with consent creates prescription v1 + timeline records + increments hospital verified count atomically.
   - Prescription correction increments version and retains v1 in `versionHistory`.
6. **Report Quarantine, Encryption & Signed Download**:
   - Invalid extension/magic bytes rejected (`400`).
   - Valid PDF/PNG enters quarantine, worker scans & promotes to AES-256-GCM clean storage, signed 5m token downloads decrypted bytes; expired/tampered token rejected (`401`).
7. **Audit Log Hash Chain**:
   - Tamper-evident hash chain verification passes across workflow operations and detects manual DB modification.
