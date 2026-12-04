# MediTrack — Business Rules

All business rules below are enforced on the backend regardless of frontend UI state.

- **BR-001 (Permanent MUHID)**: Every registered patient receives one immutable permanent `MUHID` (`MT-2026-XXXXXX`). Account recovery never alters a patient's `MUHID`.
- **BR-002 (Duplicate Identity Review)**: Patient registration checks for existing email or `(normalized name + dob)` collisions. Conflicts fail with `409 DUPLICATE_IDENTITY_CONFLICT` and are never auto-merged.
- **BR-003 (Zero-Trust MUHID Lookup)**: Knowing or entering a patient's `MUHID` never grants access to clinical records, reports, or prescriptions.
- **BR-004 (Consent-Gated Clinical Access)**: A doctor can retrieve a patient's clinical history or download reports only if:
  1. The doctor has `Active` credential status,
  2. The doctor belongs to an `Active` hospital tenant (`req.user.tenantId`), AND
  3. An `Active`, non-expired, non-revoked `ConsentGrant` exists for `(patientMuhid, doctorTenantId)` covering the requested `category` (and `recordId` if record-scoped).
- **BR-005 (Immediate Revocation & Expiry)**: Revoking a single grant or all grants takes effect immediately; expired grants (`expiresAtIso < now`) are treated as denied and transitioned to `Expired`.
- **BR-006 (Document Quarantine)**: Patient-uploaded reports (`PDF`, `JPG`, `JPEG`, `PNG`) enter `Quarantine Scanning` and cannot be downloaded or marked clean until the scan worker validates file magic bytes and clears them to encrypted clean storage.
- **BR-007 (Origin Distinction)**: Patient-uploaded documents are always labeled `Patient Uploaded`; hospital/doctor-created clinical records and prescriptions are labeled `Provider Verified`.
- **BR-008 (Immutable Versioned Prescriptions)**: Finalizing a prescription atomically creates the `Prescription` (v1), `PrescriptionVersion` snapshot, prescription timeline `MedicalRecord`, consultation `MedicalRecord`, increments the originating hospital's `verifiedRecordsCount`, and logs an audit event. Corrections increment `version` and retain all prior versions.
- **BR-009 (Tenant Isolation)**: Hospital staff (`doctor`, `hospital`) can only access organizational data (roster, invitations, SOS queue) belonging to their verified `tenantId`. Cross-tenant clinical reads are allowed only via BR-004.
- **BR-010 (No Default Admin Clinical Access)**: Platform `admin` and `hospital` tenant operators cannot read patient medical timelines, reports, or prescriptions by default.
- **BR-011 (Emergency SOS Scope & Audit)**: Emergency SOS transmits only `bloodGroup`, `allergies`, `activeConditions`, and `emergencyContact` to the chosen hospital tenant, never unlocking full clinical history, and records an immutable audit event on both dispatch and hospital acknowledgement.
- **BR-012 (MFA Requirement)**: `doctor`, `hospital`, and `admin` logins require MFA verification in addition to valid password credentials.
