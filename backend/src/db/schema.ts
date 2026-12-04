import { DatabaseSync } from 'node:sqlite';

export function applySchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS hospitals (
      id TEXT PRIMARY KEY,
      tenantId TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      accreditation TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Pending', 'Suspended')),
      verifiedRecordsCount INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      registrationNumber TEXT NOT NULL UNIQUE,
      department TEXT NOT NULL,
      hospitalName TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Pending', 'Rejected')),
      invitationExpiresAt TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_doctors_tenant_status ON doctors(tenantId, status);

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      muhid TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      initials TEXT NOT NULL,
      ageGender TEXT NOT NULL,
      dob TEXT NOT NULL,
      bloodGroup TEXT NOT NULL,
      allergiesJson TEXT NOT NULL,
      chronicConditions TEXT NOT NULL,
      emergencyContact TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      abhaLinked INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_patients_name_dob ON patients(lower(name), dob);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('patient', 'doctor', 'hospital', 'admin')),
      tenantId TEXT,
      patientMuhid TEXT,
      doctorId TEXT,
      mfaSecret TEXT,
      mfaEnabled INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Suspended')) DEFAULT 'Active',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_role_tenant ON users(role, tenantId);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tokenHash TEXT NOT NULL UNIQUE,
      expiresAt TEXT NOT NULL,
      revokedAt TEXT,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(userId);

    CREATE TABLE IF NOT EXISTS medical_records (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('consultation', 'lab', 'prescription', 'discharge')),
      icon TEXT NOT NULL,
      title TEXT NOT NULL,
      dateDisplay TEXT NOT NULL,
      isoDate TEXT NOT NULL,
      hospital TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      doctor TEXT NOT NULL,
      doctorLine TEXT NOT NULL,
      verificationStatus TEXT NOT NULL CHECK (verificationStatus IN ('Provider Verified', 'Patient Uploaded', 'Quarantine Scanning')),
      summary TEXT NOT NULL,
      fileName TEXT NOT NULL,
      scanStatus TEXT NOT NULL,
      prescriptionId TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      deletedAt TEXT,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_records_patient_date ON medical_records(patientMuhid, isoDate DESC);
    CREATE INDEX IF NOT EXISTS idx_records_tenant_patient ON medical_records(tenantId, patientMuhid);

    CREATE TABLE IF NOT EXISTS medical_reports (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      fileName TEXT NOT NULL,
      mimeType TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Laboratory Result', 'Imaging / Radiology', 'Discharge Summary', 'Vaccination Record')),
      facility TEXT NOT NULL,
      dateDisplay TEXT NOT NULL,
      verificationStatus TEXT NOT NULL CHECK (verificationStatus IN ('Provider Verified', 'Patient Uploaded', 'Quarantine Scanning')),
      scanStatus TEXT NOT NULL,
      fileSize TEXT NOT NULL,
      summary TEXT NOT NULL,
      linkedRecordId TEXT NOT NULL,
      storageKey TEXT,
      encryptionIv TEXT,
      encryptionTag TEXT,
      sha256 TEXT,
      deletedAt TEXT,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reports_patient ON medical_reports(patientMuhid, createdAt DESC);

    CREATE TABLE IF NOT EXISTS prescriptions (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Completed')),
      version INTEGER NOT NULL DEFAULT 1,
      doctorId TEXT NOT NULL,
      doctorName TEXT NOT NULL,
      doctorSpecialty TEXT NOT NULL,
      hospital TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      issuedDate TEXT NOT NULL,
      followUpDate TEXT NOT NULL,
      diagnosis TEXT NOT NULL,
      clinicalNotes TEXT NOT NULL,
      medicinesJson TEXT NOT NULL,
      idempotencyKey TEXT UNIQUE,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rx_patient ON prescriptions(patientMuhid, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_rx_tenant ON prescriptions(tenantId, patientMuhid);

    CREATE TABLE IF NOT EXISTS prescription_versions (
      id TEXT PRIMARY KEY,
      prescriptionId TEXT NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      updatedAt TEXT NOT NULL,
      updatedBy TEXT NOT NULL,
      note TEXT NOT NULL,
      snapshotJson TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rx_versions_rx ON prescription_versions(prescriptionId, version ASC);

    CREATE TABLE IF NOT EXISTS consent_requests (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      doctorId TEXT,
      doctorName TEXT NOT NULL,
      specialty TEXT NOT NULL,
      hospital TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      windowLabel TEXT NOT NULL,
      scopeLabel TEXT NOT NULL,
      allowedCategoriesJson TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Declined')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_consent_req_patient ON consent_requests(patientMuhid, status);

    CREATE TABLE IF NOT EXISTS consent_grants (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      recipientLabel TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      scopeLabel TEXT NOT NULL,
      allowedCategoriesJson TEXT NOT NULL,
      expiryDisplay TEXT NOT NULL,
      expiresAtIso TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Expired', 'Revoked')),
      recordId TEXT,
      createdAt TEXT NOT NULL,
      revokedAt TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_consent_grants_lookup ON consent_grants(patientMuhid, tenantId, status, expiresAtIso);

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      doctorId TEXT,
      doctorName TEXT NOT NULL,
      specialty TEXT NOT NULL,
      hospital TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      dateDisplay TEXT NOT NULL,
      isoDate TEXT NOT NULL,
      slot TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Confirmed', 'Completed', 'Cancelled')),
      prescriptionId TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_appt_patient ON appointments(patientMuhid, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_appt_tenant ON appointments(tenantId, isoDate);

    CREATE TABLE IF NOT EXISTS emergency_sos (
      id TEXT PRIMARY KEY,
      patientMuhid TEXT NOT NULL,
      patientName TEXT NOT NULL,
      bloodGroup TEXT NOT NULL,
      allergiesJson TEXT NOT NULL,
      activeConditions TEXT NOT NULL,
      emergencyContact TEXT NOT NULL,
      receivingHospital TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      dispatchedAt TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Acknowledged')),
      acknowledgedBy TEXT,
      acknowledgedAt TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sos_tenant_status ON emergency_sos(tenantId, status);

    CREATE TABLE IF NOT EXISTS audit_logs (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      timestamp TEXT NOT NULL,
      event TEXT NOT NULL,
      actorTenant TEXT NOT NULL,
      outcome TEXT NOT NULL CHECK (outcome IN ('Allowed', 'Blocked', 'Logged')),
      actorUserId TEXT,
      tenantId TEXT,
      patientMuhid TEXT,
      prevHash TEXT NOT NULL,
      entryHash TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outbox_events (
      id TEXT PRIMARY KEY,
      eventType TEXT NOT NULL,
      payloadJson TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'processed', 'dlq')) DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      lastError TEXT,
      createdAt TEXT NOT NULL,
      processedAt TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_events(status, createdAt ASC);
  `);
}
