# MediTrack — Database Design

## Strategy
- **Database**: MongoDB, using the `MONGODB_DB` database (default `meditrack`) and the official Node.js driver.
- **Collections**: Collections are created by MongoDB when documents are inserted. The backend creates its required indexes at startup.
- **Transactions**: Multi-document writes use MongoDB sessions. Use MongoDB Atlas or a local replica set; standalone MongoDB servers do not support these transactions.
- **Document shape**: Existing camelCase fields are retained. Fields that were JSON strings in SQLite (for example `allergiesJson` and `medicinesJson`) remain JSON strings for compatibility.

The backend no longer reads `backend/data/meditrack.db`. Existing SQLite data is not automatically copied; migrate it separately before switching production traffic.

## Entities & Schemas

### 1. `users` (Platform Domain)
- `id` (TEXT PK), `email` (TEXT UNIQUE NOT NULL), `passwordHash` (TEXT NOT NULL), `name` (TEXT NOT NULL), `role` (`patient | doctor | hospital | admin`), `tenantId` (TEXT NULL), `patientMuhid` (TEXT NULL), `doctorId` (TEXT NULL), `mfaSecret` (TEXT NULL), `mfaEnabled` (INTEGER 0/1), `status` (`Active | Suspended`), `createdAt`, `updatedAt`
- Indexes: `UNIQUE(email)`, `idx_users_role_tenant(role, tenantId)`

### 2. `sessions` (Platform Domain — Refresh Token Rotation)
- `id` (TEXT PK), `userId` (TEXT FK -> users.id), `tokenHash` (TEXT UNIQUE), `expiresAt` (TEXT), `revokedAt` (TEXT NULL), `createdAt` (TEXT)
- Indexes: `idx_sessions_user(userId)`, `idx_sessions_token(tokenHash)`

### 3. `hospitals` (Platform Domain — Tenants)
- `id` (TEXT PK), `tenantId` (TEXT UNIQUE NOT NULL), `name` (TEXT NOT NULL), `city` (TEXT NOT NULL), `accreditation` (TEXT NOT NULL), `status` (`Active | Pending | Suspended`), `verifiedRecordsCount` (INTEGER DEFAULT 0), `createdAt`, `updatedAt`

### 4. `doctors` (Tenant Clinical Domain)
- `id` (TEXT PK), `name` (TEXT NOT NULL), `registrationNumber` (TEXT UNIQUE NOT NULL), `department` (TEXT NOT NULL), `hospitalName` (TEXT NOT NULL), `tenantId` (TEXT NOT NULL), `status` (`Active | Pending | Rejected`), `invitationExpiresAt` (TEXT NULL), `createdAt`, `updatedAt`
- Indexes: `idx_doctors_tenant_status(tenantId, status)`

### 5. `patients` (Global Patient Domain)
- `id` (TEXT PK), `muhid` (TEXT UNIQUE NOT NULL), `name` (TEXT NOT NULL), `initials` (TEXT NOT NULL), `ageGender` (TEXT NOT NULL), `dob` (TEXT NOT NULL), `bloodGroup` (TEXT NOT NULL), `allergiesJson` (TEXT NOT NULL), `chronicConditions` (TEXT NOT NULL), `emergencyContact` (TEXT NOT NULL), `email` (TEXT UNIQUE NOT NULL), `abhaLinked` (INTEGER 0/1), `createdAt`, `updatedAt`
- Indexes: `UNIQUE(muhid)`, `UNIQUE(email)`, `idx_patients_name_dob(lower(name), dob)`

### 6. `medical_records` (Global Patient + Originating Tenant)
- `id` (TEXT PK), `patientMuhid` (TEXT NOT NULL), `category` (`consultation | lab | prescription | discharge`), `icon` (TEXT NOT NULL), `title` (TEXT NOT NULL), `dateDisplay` (TEXT NOT NULL), `isoDate` (TEXT NOT NULL), `hospital` (TEXT NOT NULL), `tenantId` (TEXT NOT NULL), `doctor` (TEXT NOT NULL), `doctorLine` (TEXT NOT NULL), `verificationStatus` (`Provider Verified | Patient Uploaded | Quarantine Scanning`), `summary` (TEXT NOT NULL), `fileName` (TEXT NOT NULL), `scanStatus` (TEXT NOT NULL), `prescriptionId` (TEXT NULL), `version` (INTEGER DEFAULT 1), `deletedAt` (TEXT NULL), `createdAt`
- Indexes: `idx_records_patient_date(patientMuhid, isoDate DESC)`, `idx_records_tenant_patient(tenantId, patientMuhid)`

### 7. `medical_reports` (Global Patient + Encrypted Storage Metadata)
- `id` (TEXT PK), `patientMuhid` (TEXT NOT NULL), `fileName` (TEXT NOT NULL), `mimeType` (TEXT NOT NULL), `category` (TEXT NOT NULL), `facility` (TEXT NOT NULL), `dateDisplay` (TEXT NOT NULL), `verificationStatus` (`Provider Verified | Patient Uploaded | Quarantine Scanning`), `scanStatus` (TEXT NOT NULL), `fileSize` (TEXT NOT NULL), `summary` (TEXT NOT NULL), `linkedRecordId` (TEXT NOT NULL), `storageKey` (TEXT NULL), `encryptionIv` (TEXT NULL), `encryptionTag` (TEXT NULL), `sha256` (TEXT NULL), `deletedAt` (TEXT NULL), `createdAt`
- Indexes: `idx_reports_patient(patientMuhid, createdAt DESC)`

### 8. `prescriptions` & `prescription_versions` (Tenant Clinical Domain)
- `prescriptions`: `id` (TEXT PK), `patientMuhid`, `title`, `status` (`Active | Completed`), `version` (INTEGER), `doctorId`, `doctorName`, `doctorSpecialty`, `hospital`, `tenantId`, `issuedDate`, `followUpDate`, `diagnosis`, `clinicalNotes`, `medicinesJson`, `idempotencyKey` (TEXT UNIQUE NULL), `createdAt`, `updatedAt`
- `prescription_versions`: `id` (TEXT PK), `prescriptionId` (FK), `version` (INTEGER), `updatedAt` (TEXT), `updatedBy` (TEXT), `note` (TEXT), `snapshotJson` (TEXT)
- Indexes: `idx_rx_patient(patientMuhid, createdAt DESC)`, `idx_rx_tenant(tenantId, patientMuhid)`

### 9. `consent_requests` & `consent_grants` (Global Patient Domain)
- `consent_requests`: `id` (TEXT PK), `patientMuhid`, `doctorId`, `doctorName`, `specialty`, `hospital`, `tenantId`, `windowLabel`, `scopeLabel`, `allowedCategoriesJson`, `status` (`Pending | Approved | Declined`), `createdAt`, `updatedAt`
- `consent_grants`: `id` (TEXT PK), `patientMuhid`, `recipientLabel`, `tenantId`, `scopeLabel`, `allowedCategoriesJson`, `expiryDisplay`, `expiresAtIso` (TEXT NOT NULL), `status` (`Active | Expired | Revoked`), `recordId` (TEXT NULL), `createdAt`, `revokedAt` (TEXT NULL)
- Indexes: `idx_consent_grants_lookup(patientMuhid, tenantId, status, expiresAtIso)`

### 10. `appointments` (Tenant Clinical Domain)
- `id` (TEXT PK), `patientMuhid`, `doctorId`, `doctorName`, `specialty`, `hospital`, `tenantId`, `dateDisplay`, `isoDate`, `slot`, `status` (`Confirmed | Completed | Cancelled`), `prescriptionId` (TEXT NULL), `createdAt`, `updatedAt`
- Indexes: `idx_appt_patient(patientMuhid, createdAt DESC)`, `idx_appt_tenant(tenantId, isoDate)`

### 11. `emergency_sos` (Tenant Clinical Domain)
- `id` (TEXT PK), `patientMuhid`, `patientName`, `bloodGroup`, `allergiesJson`, `activeConditions`, `emergencyContact`, `receivingHospital`, `tenantId`, `dispatchedAt`, `status` (`Active | Acknowledged`), `acknowledgedBy` (TEXT NULL), `acknowledgedAt` (TEXT NULL)
- Indexes: `idx_sos_tenant_status(tenantId, status)`

### 12. `audit_logs` & `outbox_events` (Audit & Messaging Domain)
- `audit_logs`: `seq` (INTEGER PK AUTOINCREMENT), `id` (TEXT UNIQUE), `timestamp` (TEXT), `event` (TEXT), `actorTenant` (TEXT), `outcome` (`Allowed | Blocked | Logged`), `actorUserId` (TEXT NULL), `tenantId` (TEXT NULL), `patientMuhid` (TEXT NULL), `prevHash` (TEXT NOT NULL), `entryHash` (TEXT NOT NULL)
- `outbox_events`: `id` (TEXT PK), `eventType` (TEXT), `payloadJson` (TEXT), `status` (`pending | processing | processed | dlq`), `attempts` (INTEGER DEFAULT 0), `lastError` (TEXT NULL), `createdAt`, `processedAt` (TEXT NULL)

## Soft Deletion & Audit Strategy
- Clinical records (`medical_records`, `medical_reports`) use `deletedAt` soft deletion rather than hard deletion; `prescriptions` are immutable and corrected via new entries in `prescription_versions`.
- `audit_logs` are append-only and SHA-256 hash-chained (`entryHash = SHA256(prevHash + id + timestamp + event + actorTenant + outcome)`).
