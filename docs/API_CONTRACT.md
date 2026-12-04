# MediTrack — API Contract

Base path: `/api/v1`

Standard success envelope:
```json
{
  "success": true,
  "data": {}
}
```

Standard error envelope (see [ERROR_HANDLING.md](file:///c:/Users/Student/Downloads/untitled/docs/ERROR_HANDLING.md)):
```json
{
  "success": false,
  "message": "Human-readable message",
  "code": "ERROR_CODE",
  "errors": []
}
```

---

## Health & System

### `GET /api/v1/health`
- **Auth**: Public
- **Response (200)**: `{ success: true, data: { status: "ok", uptimeSeconds, db: "connected", worker: "running" } }`

---

## Authentication & Identity (`/api/v1/auth`)

### `POST /api/v1/auth/login`
- **Auth**: Public
- **Request**: `{ identifier, password, role, mfaCode? }` (`role`: `patient | doctor | hospital | admin`; `mfaCode` 6 digits required when `role !== 'patient'`)
- **Response (200)**: `{ success: true, data: { accessToken, refreshToken, expiresIn, user: { id, email, name, role, tenantId?, muhid?, doctorId? }, patientProfile? } }`
- **Errors**: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `401 MFA_REQUIRED`, `403 ACCOUNT_SUSPENDED`

### `POST /api/v1/auth/refresh`
- **Auth**: Public (rotated refresh token in body `{ refreshToken }` or `meditrack_refresh` cookie)
- **Response (200)**: `{ success: true, data: { accessToken, refreshToken, expiresIn } }`
- **Errors**: `401 INVALID_REFRESH_TOKEN`

### `POST /api/v1/auth/logout`
- **Auth**: Authenticated
- **Request**: `{ refreshToken? }`
- **Response (204)**: No content

### `POST /api/v1/auth/register-patient`
- **Auth**: Public
- **Request**: `{ name, email, password?, dob, bloodGroup, allergies?, chronicConditions?, emergencyContact?, abhaLinked? }`
- **Validation**: Unique email; duplicate check on `(lower(name), dob)` rejects conflict with `409 DUPLICATE_IDENTITY_CONFLICT` without auto-merging.
- **Response (201)**: `{ success: true, data: { muhid, patient: PatientProfile, accessToken, refreshToken, user } }`

### `POST /api/v1/auth/recover`
- **Auth**: Public
- **Request**: `{ email }`
- **Response (200)**: `{ success: true, data: { message, muhidPreserved: true } }` (never leaks whether non-existent emails are registered in production mode; logs audit event).

### `GET /api/v1/auth/me`
- **Auth**: Authenticated
- **Response (200)**: `{ success: true, data: { user, patientProfile?, hospital?, doctor? } }`

---

## Patient Portal & Timeline (`/api/v1/patients`, `/api/v1/records`)

### `GET /api/v1/patients/me`
- **Auth**: `patient`
- **Response (200)**: `{ success: true, data: { patient: PatientProfile, qrPayload: string } }`

### `GET /api/v1/records`
- **Auth**: `patient` (own records only)
- **Query**: `?category=all|consultation|lab|prescription|discharge&q=...&sort=newest|oldest&hospital=...&doctor=...&limit=20&cursor=...`
- **Response (200)**: `{ success: true, data: { records: MedicalRecord[], total: number, nextCursor: string | null } }`

### `GET /api/v1/records/:recordId`
- **Auth**: `patient` (owner)
- **Response (200)**: `{ success: true, data: { record: MedicalRecord } }`

---

## Medical Reports & Encrypted Storage (`/api/v1/reports`)

### `GET /api/v1/reports`
- **Auth**: `patient` (own reports)
- **Response (200)**: `{ success: true, data: { reports: MedicalReport[] } }`

### `POST /api/v1/reports`
- **Auth**: `patient` (or verified `doctor` with active consent + tenant)
- **Request**: JSON `{ fileName, fileSize?, contentBase64?, category, facility, notes? }` OR `multipart/form-data`
- **Validation**: Allowed extensions `.pdf`, `.jpg`, `.jpeg`, `.png`; max size 10 MB; magic bytes checked when binary/base64 provided.
- **Response (201)**: `{ success: true, data: { report: MedicalReport, record: MedicalRecord } }` (Enters `Quarantine Scanning`, worker promotes to `Patient Uploaded` / `Encrypted S3 · Clean` asynchronously or immediately on inline scan).

### `POST /api/v1/reports/:reportId/download-token`
- **Auth**: `patient` (owner) or `doctor` (with active consent covering report's category/record)
- **Params**: `:reportId` accepts either `MedicalReport.id` or `linkedRecordId`
- **Response (200)**: `{ success: true, data: { token, expiresAt, downloadUrl } }` (5-minute TTL)

### `GET /api/v1/reports/:reportId/download?token=...`
- **Auth**: Signed 5m download token (or authenticated owner/consented doctor)
- **Response (200)**: Decrypted file stream or clinical summary document (`Content-Disposition: attachment`).

---

## Prescriptions (`/api/v1/prescriptions`)

### `GET /api/v1/prescriptions`
- **Auth**: `patient` (own prescriptions)
- **Response (200)**: `{ success: true, data: { prescriptions: Prescription[] } }`

### `POST /api/v1/prescriptions`
- **Auth**: `doctor` (verified, active status, active hospital tenant, and active patient consent OR active consultation)
- **Headers**: Optional `Idempotency-Key`
- **Request**: `{ patientMuhid, diagnosis, followUpDate, medicines: PrescriptionMedicine[], clinicalNotes }`
- **Response (201)**: `{ success: true, data: { prescription: Prescription, timelineRecords: MedicalRecord[] } }`

### `PATCH /api/v1/prescriptions/:prescriptionId`
- **Auth**: `doctor` (original prescribing doctor / same tenant, active consent)
- **Request**: `{ diagnosis?, followUpDate?, medicines?, clinicalNotes?, correctionNote }`
- **Response (200)**: `{ success: true, data: { prescription: Prescription } }` (Increments `version`, appends immutable `versionHistory` entry).

---

## Consent & Privacy (`/api/v1/consents`)

### `GET /api/v1/consents`
- **Auth**: `patient` (own requests & grants)
- **Response (200)**: `{ success: true, data: { requests: ConsentRequest[], grants: ConsentGrant[], pendingCount: number } }`

### `POST /api/v1/consents/requests`
- **Auth**: `doctor` (verified, active tenant)
- **Request**: `{ patientMuhid, windowLabel?, scopeLabel?, allowedCategories? }`
- **Response (201/200)**: `{ success: true, data: { request: ConsentRequest, alreadyPending: boolean, message: string } }`

### `POST /api/v1/consents/requests/:requestId/approve`
- **Auth**: `patient` (request owner only)
- **Response (200)**: `{ success: true, data: { request: ConsentRequest, grant: ConsentGrant } }`

### `POST /api/v1/consents/requests/:requestId/decline`
- **Auth**: `patient` (request owner only)
- **Response (200)**: `{ success: true, data: { request: ConsentRequest } }`

### `POST /api/v1/consents/grants`
- **Auth**: `patient` (grant record-specific or category access directly)
- **Request**: `{ recipientLabel, tenantId, scopeLabel, allowedCategories, expiryDisplay, recordId? }`
- **Response (201)**: `{ success: true, data: { grant: ConsentGrant } }`

### `POST /api/v1/consents/grants/:grantId/revoke`
- **Auth**: `patient` (grant owner only)
- **Response (200)**: `{ success: true, data: { grant: ConsentGrant } }`

### `POST /api/v1/consents/grants/revoke-all`
- **Auth**: `patient`
- **Response (200)**: `{ success: true, data: { revokedCount: number } }`

---

## Doctor Clinical Lookup (`/api/v1/doctor`)

### `GET /api/v1/doctor/patients/:muhid`
- **Auth**: `doctor` (verified, active tenant)
- **Behavior**: Returns existence + consent status for the doctor's verified `tenantId`. **Never** returns clinical records without an active, non-expired `ConsentGrant`.
- **Response (200)**: `{ success: true, data: { found: boolean, consentActive: boolean, grant?: ConsentGrant, patientSummary?: { muhid, name, ageGender, bloodGroup, allergies }, records: MedicalRecord[] } }`
  - Note: `patientSummary` and `records` are ONLY populated when `consentActive === true`; otherwise `records: []` and `patientSummary: null`.

---

## Appointments (`/api/v1/appointments`)

### `GET /api/v1/appointments/doctors`
- **Auth**: `patient` (or authenticated)
- **Query**: `?specialty=...&q=...`
- **Response (200)**: `{ success: true, data: { doctors: DoctorRosterItem[] } }` (only `Active` doctors in `Active` hospitals)

### `GET /api/v1/appointments`
- **Auth**: `patient` (own) or `doctor` (own tenant)
- **Response (200)**: `{ success: true, data: { appointments: Appointment[] } }`

### `POST /api/v1/appointments`
- **Auth**: `patient`
- **Request**: `{ specialty, doctorOption, doctorId?, date, slot }`
- **Response (201)**: `{ success: true, data: { appointment: Appointment } }`

### `POST /api/v1/appointments/:appointmentId/cancel`
- **Auth**: `patient` (owner)
- **Response (200)**: `{ success: true, data: { appointment: Appointment } }`

---

## Emergency SOS (`/api/v1/sos`)

### `POST /api/v1/sos`
- **Auth**: `patient`
- **Request**: `{ receivingHospital, tenantId? }`
- **Response (201)**: `{ success: true, data: { sos: EmergencySOS } }`

### `GET /api/v1/sos`
- **Auth**: `patient` (own SOS) or `hospital` (own `tenantId` SOS only)
- **Response (200)**: `{ success: true, data: { sosEvents: EmergencySOS[] } }`

### `POST /api/v1/sos/:sosId/acknowledge`
- **Auth**: `hospital` (must match `sos.tenantId`)
- **Response (200)**: `{ success: true, data: { sos: EmergencySOS } }`

---

## Hospital Tenant Operations (`/api/v1/hospital`)

### `GET /api/v1/hospital/overview`
- **Auth**: `hospital` (scoped to verified `req.user.tenantId`)
- **Response (200)**: `{ success: true, data: { hospital: HospitalTenant, doctors: DoctorRosterItem[], sosEvents: EmergencySOS[], metrics: { registeredDoctors, verifiedRecordsCount, activeSosCount } } }`

### `POST /api/v1/hospital/doctors/invite`
- **Auth**: `hospital` (scoped to verified `req.user.tenantId`)
- **Request**: `{ name, registrationNumber, department, email? }`
- **Response (201)**: `{ success: true, data: { doctor: DoctorRosterItem, invitationExpiresAt } }`

---

## Platform Administration & Audit (`/api/v1/admin`)

### `GET /api/v1/admin/overview`
- **Auth**: `admin` (No clinical record access)
- **Query**: `?outcome=ALL|Allowed|Blocked|Logged`
- **Response (200)**: `{ success: true, data: { hospitals: HospitalTenant[], doctors: DoctorRosterItem[], auditEvents: AuditEvent[], integrity: { valid: boolean, checkedCount: number } } }`

### `PATCH /api/v1/admin/hospitals/:hospitalId/status`
- **Auth**: `admin`
- **Request**: `{ status: 'Active' | 'Pending' | 'Suspended' }`
- **Response (200)**: `{ success: true, data: { hospital: HospitalTenant } }`

### `PATCH /api/v1/admin/doctors/:doctorId/status`
- **Auth**: `admin`
- **Request**: `{ status: 'Active' | 'Pending' | 'Rejected' }`
- **Response (200)**: `{ success: true, data: { doctor: DoctorRosterItem } }`

### `GET /api/v1/admin/audit-logs`
- **Auth**: `admin`
- **Query**: `?outcome=ALL|Allowed|Blocked|Logged&limit=100`
- **Response (200)**: `{ success: true, data: { auditEvents: AuditEvent[], chainValid: boolean } }`
