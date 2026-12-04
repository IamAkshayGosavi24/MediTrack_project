import { DatabaseSync } from 'node:sqlite';
import { Document } from 'mongodb';
import type { DatabaseClient } from '../config/database';
import { applySchema } from './schema';
import { hashPassword, sha256Hex } from '../utils/crypto';

export function computeAuditHash(
  prevHash: string,
  id: string,
  timestamp: string,
  event: string,
  actorTenant: string,
  outcome: string
): string {
  return sha256Hex(`${prevHash}|${id}|${timestamp}|${event}|${actorTenant}|${outcome}`);
}

export interface SeedDatabaseClient {
  db: DatabaseSync;
  transaction<T>(fn: () => T): T;
}

export function seedDatabase(client: SeedDatabaseClient): void {
  const existing = client.db.prepare('SELECT COUNT(*) AS cnt FROM patients').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const nowIso = new Date().toISOString();

  client.transaction(() => {
    // 1. Hospitals (Tenants)
    const insertHosp = client.db.prepare(`
      INSERT INTO hospitals (id, tenantId, name, city, accreditation, status, verifiedRecordsCount, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertHosp.run(
      'HOSP-01',
      'TENANT-BLR-014',
      "St. John's Medical Center",
      'Bengaluru',
      'NABH Accredited',
      'Active',
      1840,
      nowIso,
      nowIso
    );
    insertHosp.run(
      'HOSP-02',
      'TENANT-BLR-029',
      'Narayana Health City',
      'Bengaluru',
      'NABH Accreditation Verified',
      'Pending',
      0,
      nowIso,
      nowIso
    );
    insertHosp.run(
      'HOSP-03',
      'TENANT-BLR-021',
      'Fortis Memorial Hospital',
      'Bengaluru',
      'NABH Accredited',
      'Active',
      920,
      nowIso,
      nowIso
    );
    insertHosp.run(
      'HOSP-04',
      'TENANT-BLR-003',
      'Manipal Hospital, Old Airport Road',
      'Bengaluru',
      'NABH Accredited',
      'Active',
      1410,
      nowIso,
      nowIso
    );
    insertHosp.run(
      'HOSP-05',
      'TENANT-BLR-009',
      'Apollo Diagnostics, Bengaluru',
      'Bengaluru',
      'NABL Accredited',
      'Active',
      615,
      nowIso,
      nowIso
    );

    // 2. Doctors
    const insertDoc = client.db.prepare(`
      INSERT INTO doctors (id, name, registrationNumber, department, hospitalName, tenantId, status, invitationExpiresAt, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertDoc.run(
      'DOC-01',
      'Dr. Arvind Kulkarni',
      'KMC-48291',
      'Pulmonology',
      "St. John's Medical Center",
      'TENANT-BLR-014',
      'Active',
      null,
      nowIso,
      nowIso
    );
    insertDoc.run(
      'DOC-02',
      'Dr. Priya Menon',
      'KMC-51904',
      'Emergency Medicine',
      "St. John's Medical Center",
      'TENANT-BLR-014',
      'Active',
      null,
      nowIso,
      nowIso
    );
    insertDoc.run(
      'DOC-03',
      'Dr. Sneha Deshmukh',
      'MMC-88312',
      'Cardiology',
      'Fortis Memorial Hospital',
      'TENANT-BLR-021',
      'Pending',
      null,
      nowIso,
      nowIso
    );
    insertDoc.run(
      'DOC-04',
      'Dr. Meera Nair',
      'KMC-39102',
      'Cardiology',
      'Fortis Memorial Hospital',
      'TENANT-BLR-021',
      'Active',
      null,
      nowIso,
      nowIso
    );
    insertDoc.run(
      'DOC-05',
      'Dr. Vikram Sethi',
      'KMC-44210',
      'Orthopedics',
      'Manipal Hospital, Old Airport Road',
      'TENANT-BLR-003',
      'Active',
      null,
      nowIso,
      nowIso
    );

    // 3. Patients
    client.db
      .prepare(
        `INSERT INTO patients (id, muhid, name, initials, ageGender, dob, bloodGroup, allergiesJson, chronicConditions, emergencyContact, email, abhaLinked, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'pat-1',
        'MT-2026-048192',
        'Aarav Sharma',
        'AS',
        '34M',
        '1992-05-14',
        'O+ Positive',
        JSON.stringify(['Penicillin', 'Sulfa Drugs']),
        'Mild Intermittent Asthma (Budesonide inhaler)',
        'Priya Sharma (Spouse) · +91 98450 22190',
        'aarav.sharma@example.in',
        1,
        nowIso,
        nowIso
      );

    // 4. Users (all 4 roles + second hospital doctor for cross-tenant tests)
    const insertUser = client.db.prepare(`
      INSERT INTO users (id, email, passwordHash, name, role, tenantId, patientMuhid, doctorId, mfaSecret, mfaEnabled, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertUser.run(
      'USR-PAT-01',
      'aarav.sharma@example.in',
      hashPassword('Patient@123'),
      'Aarav Sharma',
      'patient',
      null,
      'MT-2026-048192',
      null,
      null,
      0,
      'Active',
      nowIso,
      nowIso
    );
    insertUser.run(
      'USR-DOC-01',
      'dr.kulkarni@stjohns.org',
      hashPassword('Doctor@123'),
      'Dr. Arvind Kulkarni',
      'doctor',
      'TENANT-BLR-014',
      null,
      'DOC-01',
      'JBSWY3DPEHPK3PXP',
      1,
      'Active',
      nowIso,
      nowIso
    );
    insertUser.run(
      'USR-DOC-04',
      'dr.nair@fortis.org',
      hashPassword('Doctor@123'),
      'Dr. Meera Nair',
      'doctor',
      'TENANT-BLR-021',
      null,
      'DOC-04',
      'JBSWY3DPEHPK3PXP',
      1,
      'Active',
      nowIso,
      nowIso
    );
    insertUser.run(
      'USR-DOC-03',
      'dr.deshmukh@fortis.org',
      hashPassword('Doctor@123'),
      'Dr. Sneha Deshmukh',
      'doctor',
      'TENANT-BLR-021',
      null,
      'DOC-03',
      'JBSWY3DPEHPK3PXP',
      1,
      'Active',
      nowIso,
      nowIso
    );
    insertUser.run(
      'USR-HOSP-01',
      'ops@stjohns.org',
      hashPassword('Hospital@123'),
      "St. John's Tenant Ops",
      'hospital',
      'TENANT-BLR-014',
      null,
      null,
      'JBSWY3DPEHPK3PXP',
      1,
      'Active',
      nowIso,
      nowIso
    );
    insertUser.run(
      'USR-HOSP-03',
      'ops@fortis.org',
      hashPassword('Hospital@123'),
      'Fortis Tenant Ops',
      'hospital',
      'TENANT-BLR-021',
      null,
      null,
      'JBSWY3DPEHPK3PXP',
      1,
      'Active',
      nowIso,
      nowIso
    );
    insertUser.run(
      'USR-ADM-01',
      'secops@meditrack.in',
      hashPassword('Admin@123'),
      'Platform SecOps',
      'admin',
      null,
      null,
      null,
      'JBSWY3DPEHPK3PXP',
      1,
      'Active',
      nowIso,
      nowIso
    );

    // 5. Medical Records
    const insertRec = client.db.prepare(`
      INSERT INTO medical_records (id, patientMuhid, category, icon, title, dateDisplay, isoDate, hospital, tenantId, doctor, doctorLine, verificationStatus, summary, fileName, scanStatus, prescriptionId, version, deletedAt, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?)
    `);
    insertRec.run(
      'REC-2026-8841',
      'MT-2026-048192',
      'lab',
      'science',
      'CBC & Lipid Panel',
      '24 Nov 2026',
      '2026-11-24',
      'Apollo Diagnostics, Bengaluru',
      'TENANT-BLR-009',
      'Dr. Kavita Rao (Pathology)',
      'Apollo Diagnostics, Bengaluru · Dr. Kavita Rao',
      'Provider Verified',
      'Hemoglobin 14.2 g/dL, WBC 6,400 /uL, Platelets 245,000 /uL. Total Cholesterol 178 mg/dL, LDL 102 mg/dL. All hematology and lipid markers within normal reference intervals.',
      'CBC_Lipid_Nov2026.pdf',
      'Encrypted S3 · Clean',
      null,
      '2026-11-24T10:00:00Z'
    );
    insertRec.run(
      'RX-2026-3109',
      'MT-2026-048192',
      'prescription',
      'prescriptions',
      'Respiratory Maintenance Rx',
      '12 Nov 2026',
      '2026-11-12',
      "St. John's Medical Center",
      'TENANT-BLR-014',
      'Dr. Arvind Kulkarni (Pulmonology)',
      "Dr. Arvind Kulkarni · St. John's Medical Center",
      'Provider Verified',
      'Budesonide/Formoterol 200mcg inhaler: 1 puff twice daily for 30 days. Montelukast 10mg once at night. Follow-up spirometry scheduled in 6 weeks.',
      'Prescription_RX3109.pdf',
      'Encrypted S3 · Clean',
      'RX-2026-3109',
      '2026-11-12T14:35:00Z'
    );
    insertRec.run(
      'REC-2026-7920',
      'MT-2026-048192',
      'consultation',
      'stethoscope',
      'Pulmonology Consultation',
      '12 Nov 2026',
      '2026-11-12',
      "St. John's Medical Center",
      'TENANT-BLR-014',
      'Dr. Arvind Kulkarni (Pulmonology)',
      "Dr. Arvind Kulkarni · St. John's Medical Center",
      'Provider Verified',
      'Mild intermittent asthma well-controlled. SpO2 98% on room air, clear bilateral breath sounds. Trigger avoidance counseling reinforced.',
      'Consult_Note_Nov2026.pdf',
      'Encrypted S3 · Clean',
      null,
      '2026-11-12T14:15:00Z'
    );
    insertRec.run(
      'RPT-2026-4412',
      'MT-2026-048192',
      'lab',
      'radiology',
      'Chest X-Ray PA View',
      '03 Oct 2026',
      '2026-10-03',
      'Metro Imaging Centre',
      'PATIENT-SELF',
      'Uploaded by Patient (Malware Scanned)',
      'Metro Imaging Centre · Malware Scanned',
      'Patient Uploaded',
      'Clear lung fields, normal cardiothoracic ratio, no pleural effusion or acute consolidation noted.',
      'Chest_XRay_Oct2026.pdf',
      'Encrypted S3 · Clean',
      null,
      '2026-10-03T09:00:00Z'
    );
    insertRec.run(
      'REC-2026-5503',
      'MT-2026-048192',
      'discharge',
      'clinical_notes',
      'Acute Bronchitis Discharge',
      '19 Aug 2026',
      '2026-08-19',
      'Manipal Hospital, Old Airport Road',
      'TENANT-BLR-003',
      'Dr. R. Subramanian (Internal Medicine)',
      'Manipal Hospital · 2-day inpatient stay',
      'Provider Verified',
      'Admitted for 48 hours of nebulization and supportive hydration. Discharged afebrile with oral mucolytics and 7-day rest advisory.',
      'Discharge_Aug2026.pdf',
      'Encrypted S3 · Clean',
      null,
      '2026-08-19T11:00:00Z'
    );

    // 6. Medical Reports
    const insertRpt = client.db.prepare(`
      INSERT INTO medical_reports (id, patientMuhid, fileName, mimeType, category, facility, dateDisplay, verificationStatus, scanStatus, fileSize, summary, linkedRecordId, storageKey, encryptionIv, encryptionTag, sha256, deletedAt, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, ?)
    `);
    insertRpt.run(
      'RPT-2026-8841',
      'MT-2026-048192',
      'CBC_Lipid_Nov2026.pdf',
      'application/pdf',
      'Laboratory Result',
      'Apollo Diagnostics',
      '24 Nov 2026',
      'Provider Verified',
      'Encrypted S3 · Clean',
      '412 KB',
      'Complete Blood Count & Fasting Lipid Profile. Hemoglobin 14.2 g/dL, LDL 102 mg/dL. Signed by Dr. Kavita Rao.',
      'REC-2026-8841',
      '2026-11-24T10:00:00Z'
    );
    insertRpt.run(
      'RPT-2026-4412',
      'MT-2026-048192',
      'Chest_XRay_Oct2026.pdf',
      'application/pdf',
      'Imaging / Radiology',
      'Metro Imaging Centre',
      '03 Oct 2026',
      'Patient Uploaded',
      'Encrypted S3 · Clean',
      '1.8 MB',
      'PA view chest radiograph uploaded by patient. Malware scan passed via S3 quarantine worker.',
      'RPT-2026-4412',
      '2026-10-03T09:00:00Z'
    );
    insertRpt.run(
      'RPT-2026-5503',
      'MT-2026-048192',
      'Discharge_Aug2026.pdf',
      'application/pdf',
      'Discharge Summary',
      'Manipal Hospital',
      '19 Aug 2026',
      'Provider Verified',
      'Encrypted S3 · Clean',
      '680 KB',
      '2-day inpatient stay discharge summary for acute bronchitis. Signed by Dr. R. Subramanian.',
      'REC-2026-5503',
      '2026-08-19T11:00:00Z'
    );
    insertRpt.run(
      'RPT-2026-2104',
      'MT-2026-048192',
      'Spirometry_Baseline_Jun2026.pdf',
      'application/pdf',
      'Laboratory Result',
      'PulmoCare Diagnostics',
      '14 Jun 2026',
      'Patient Uploaded',
      'Encrypted S3 · Clean',
      '520 KB',
      'Pre- and post-bronchodilator spirometry study showing mild reversible airway obstruction.',
      'REC-2026-7920',
      '2026-06-14T10:00:00Z'
    );

    // 7. Prescriptions + Versions
    const insertRx = client.db.prepare(`
      INSERT INTO prescriptions (id, patientMuhid, title, status, version, doctorId, doctorName, doctorSpecialty, hospital, tenantId, issuedDate, followUpDate, diagnosis, clinicalNotes, medicinesJson, idempotencyKey, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
    `);
    const rx1Meds = [
      {
        name: 'Budesonide / Formoterol',
        dosage: '200 mcg',
        frequency: '1 puff twice daily',
        duration: '30 days',
        instructions: 'Rinse mouth after inhalation',
      },
      {
        name: 'Montelukast Sodium',
        dosage: '10 mg',
        frequency: 'Once at bedtime',
        duration: '30 days',
        instructions: 'Take after evening meal',
      },
    ];
    insertRx.run(
      'RX-2026-3109',
      'MT-2026-048192',
      'Respiratory Maintenance Rx',
      'Active',
      2,
      'DOC-01',
      'Dr. Arvind Kulkarni',
      'Pulmonology',
      "St. John's Medical Center",
      'TENANT-BLR-014',
      '12 Nov 2026',
      '24 Dec 2026',
      'Mild Intermittent Asthma — Maintenance',
      '1 puff twice daily. Rinse mouth after inhalation. Avoid cold air triggers.',
      JSON.stringify(rx1Meds),
      '2026-11-12T14:20:00Z',
      '2026-11-12T14:35:00Z'
    );

    const rx2Meds = [
      {
        name: 'Ambroxol Hydrochloride',
        dosage: '30 mg',
        frequency: 'Twice daily',
        duration: '7 days',
        instructions: 'Take after meals with warm water',
      },
    ];
    insertRx.run(
      'RX-2026-1940',
      'MT-2026-048192',
      'Acute Bronchitis Course',
      'Completed',
      1,
      'DOC-05',
      'Dr. R. Subramanian',
      'Internal Medicine',
      'Manipal Hospital',
      'TENANT-BLR-003',
      '19 Aug 2026',
      '28 Aug 2026',
      'Acute Viral Bronchitis',
      'Completed 7-day supportive course with hydration and mucolytics.',
      JSON.stringify(rx2Meds),
      '2026-08-19T11:10:00Z',
      '2026-08-19T11:10:00Z'
    );

    const insertRxVer = client.db.prepare(`
      INSERT INTO prescription_versions (id, prescriptionId, version, updatedAt, updatedBy, note, snapshotJson)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertRxVer.run(
      'RXV-3109-1',
      'RX-2026-3109',
      1,
      '12 Nov 2026 14:20',
      'Dr. Arvind Kulkarni',
      'Initial inhaler therapy issued.',
      JSON.stringify({ medicines: [rx1Meds[0]] })
    );
    insertRxVer.run(
      'RXV-3109-2',
      'RX-2026-3109',
      2,
      '12 Nov 2026 14:35',
      'Dr. Arvind Kulkarni',
      'Added Montelukast Sodium 10 mg nocturnal support.',
      JSON.stringify({ medicines: rx1Meds })
    );
    insertRxVer.run(
      'RXV-1940-1',
      'RX-2026-1940',
      1,
      '19 Aug 2026 11:10',
      'Dr. R. Subramanian',
      'Discharge prescription issued.',
      JSON.stringify({ medicines: rx2Meds })
    );

    // 8. Consent Requests & Grants
    const insertCReq = client.db.prepare(`
      INSERT INTO consent_requests (id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, windowLabel, scopeLabel, allowedCategoriesJson, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCReq.run(
      'CREQ-01',
      'MT-2026-048192',
      'DOC-04',
      'Dr. Meera Nair',
      'Cardiology',
      'Fortis Memorial Hospital',
      'TENANT-BLR-021',
      '24h window',
      'Lab Reports & Active Prescriptions',
      JSON.stringify(['lab', 'prescription']),
      'Pending',
      nowIso,
      nowIso
    );
    insertCReq.run(
      'CREQ-02',
      'MT-2026-048192',
      'DOC-05',
      'Dr. Vikram Sethi',
      'Orthopedics',
      'Manipal Hospital',
      'TENANT-BLR-003',
      '7d window',
      'Imaging Reports Only',
      JSON.stringify(['lab']),
      'Pending',
      nowIso,
      nowIso
    );

    const insertGrant = client.db.prepare(`
      INSERT INTO consent_grants (id, patientMuhid, recipientLabel, tenantId, scopeLabel, allowedCategoriesJson, expiryDisplay, expiresAtIso, status, recordId, createdAt, revokedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
    `);
    // Future expiry so St. John's active grant works seamlessly
    const futureExpiryIso = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();
    insertGrant.run(
      'GRANT-01',
      'MT-2026-048192',
      "Dr. Arvind Kulkarni · St. John's Medical Center",
      'TENANT-BLR-014',
      'Pulmonology Consults, Lab Reports & Prescriptions',
      JSON.stringify(['consultation', 'lab', 'prescription', 'discharge']),
      '12 Dec 2026',
      futureExpiryIso,
      'Active',
      null,
      nowIso
    );
    insertGrant.run(
      'GRANT-02',
      'MT-2026-048192',
      'Apollo Diagnostics · Bengaluru',
      'TENANT-BLR-009',
      'Lab Report Contribution Only',
      JSON.stringify(['lab']),
      '24 Nov 2026',
      '2026-11-24T23:59:59.000Z',
      'Expired',
      null,
      '2026-11-20T10:00:00Z'
    );

    // 9. Appointments
    const insertAppt = client.db.prepare(`
      INSERT INTO appointments (id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, dateDisplay, isoDate, slot, status, prescriptionId, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAppt.run(
      'APT-2026-401',
      'MT-2026-048192',
      'DOC-04',
      'Dr. Meera Nair',
      'Cardiology',
      'Fortis Memorial Hospital',
      'TENANT-BLR-021',
      '08 Dec 2026, 10:30',
      '2026-12-08',
      '10:30',
      'Confirmed',
      null,
      nowIso,
      nowIso
    );
    insertAppt.run(
      'APT-2026-312',
      'MT-2026-048192',
      'DOC-01',
      'Dr. Arvind Kulkarni',
      'Pulmonology',
      "St. John's Medical Center",
      'TENANT-BLR-014',
      '12 Nov 2026, 14:15',
      '2026-11-12',
      '14:15',
      'Completed',
      'RX-2026-3109',
      '2026-11-10T09:00:00Z',
      '2026-11-12T15:00:00Z'
    );

    // 10. Emergency SOS
    client.db
      .prepare(
        `INSERT INTO emergency_sos (id, patientMuhid, patientName, bloodGroup, allergiesJson, activeConditions, emergencyContact, receivingHospital, tenantId, dispatchedAt, status, acknowledgedBy, acknowledgedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`
      )
      .run(
        'SOS-2026-091',
        'MT-2026-048192',
        'Aarav Sharma',
        'O+',
        JSON.stringify(['Penicillin', 'Sulfa Drugs']),
        'Mild Intermittent Asthma (Budesonide inhaler)',
        'Priya Sharma (Spouse) · +91 98450 22190',
        "St. John's Medical Center — Emergency Dept",
        'TENANT-BLR-014',
        '2026-12-03 00:05:11',
        'Active'
      );

    // 11. Hash-chained initial Audit Events
    const insertAudit = client.db.prepare(`
      INSERT INTO audit_logs (id, timestamp, event, actorTenant, outcome, actorUserId, tenantId, patientMuhid, prevHash, entryHash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const genesis = 'GENESIS';
    const hash1 = computeAuditHash(
      genesis,
      'AUD-101',
      '2026-12-03 00:14:22',
      'ConsentGranted',
      'MT-2026-048192 → TENANT-BLR-014',
      'Allowed'
    );
    insertAudit.run(
      'AUD-101',
      '2026-12-03 00:14:22',
      'ConsentGranted',
      'MT-2026-048192 → TENANT-BLR-014',
      'Allowed',
      'USR-PAT-01',
      'TENANT-BLR-014',
      'MT-2026-048192',
      genesis,
      hash1
    );
    const hash2 = computeAuditHash(
      hash1,
      'AUD-102',
      '2026-12-03 00:09:05',
      'CrossTenantDenied',
      'Unverified Token → TENANT-MUM-008',
      'Blocked'
    );
    insertAudit.run(
      'AUD-102',
      '2026-12-03 00:09:05',
      'CrossTenantDenied',
      'Unverified Token → TENANT-MUM-008',
      'Blocked',
      null,
      'TENANT-MUM-008',
      null,
      hash1,
      hash2
    );
  });
}

export async function seedMongoDatabase(client: DatabaseClient): Promise<void> {
  if ((await client.collection('patients').countDocuments()) > 0) return;

  const sqlite = new DatabaseSync(':memory:');
  try {
    applySchema(sqlite);
    seedDatabase({
      db: sqlite,
      transaction<T>(fn: () => T): T {
        sqlite.exec('BEGIN IMMEDIATE');
        try {
          const result = fn();
          sqlite.exec('COMMIT');
          return result;
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
    });

    const collections = [
      'users',
      'sessions',
      'hospitals',
      'doctors',
      'patients',
      'medical_records',
      'medical_reports',
      'prescriptions',
      'prescription_versions',
      'consent_requests',
      'consent_grants',
      'appointments',
      'emergency_sos',
      'audit_logs',
      'outbox_events',
    ];

    await client.transaction(async () => {
      for (const name of collections) {
        const rows = sqlite.prepare(`SELECT * FROM "${name}"`).all() as Document[];
        if (rows.length > 0) {
          await client.collection(name).insertMany(rows, client.options());
        }
      }

      const auditRows = sqlite.prepare('SELECT seq FROM audit_logs').all() as Array<{ seq: number }>;
      const maxAuditSequence = auditRows.reduce((max, row) => Math.max(max, row.seq), 0);
      if (maxAuditSequence > 0) {
        await client
          .collection<Document & { _id: string; seq: number }>('counters')
          .updateOne(
            { _id: 'audit_logs' },
            { $setOnInsert: { seq: maxAuditSequence } },
            { ...client.options(), upsert: true }
          );
      }
    });
  } finally {
    sqlite.close();
  }
}
