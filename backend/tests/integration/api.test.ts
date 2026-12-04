import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp, MediTrackBackend } from '../../src/app';

interface ApiResponse<T = any> {
  status: number;
  body: {
    success: boolean;
    data?: T;
    message?: string;
    code?: string;
    errors?: Array<{ field: string; message: string }>;
  };
}

async function requestJson<T = any>(
  baseUrl: string,
  method: string,
  urlPath: string,
  options: { token?: string; body?: unknown; headers?: Record<string, string> } = {}
): Promise<ApiResponse<T>> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  return { status: res.status, body };
}

async function loginAs(
  baseUrl: string,
  identifier: string,
  password: string,
  role: 'patient' | 'doctor' | 'hospital' | 'admin',
  mfaCode?: string
) {
  return requestJson<{
    accessToken: string;
    refreshToken: string;
    user: { id: string; role: string; tenantId: string | null; muhid: string | null };
  }>(baseUrl, 'POST', '/api/v1/auth/login', {
    body: { identifier, password, role, mfaCode },
  });
}

test('MediTrack End-to-End Integration Suite', async (t) => {
  const tmpStorage = fs.mkdtempSync(path.join(os.tmpdir(), 'meditrack-test-'));
  const testDatabaseName = `meditrack_test_${crypto.randomUUID().replace(/-/g, '')}`;
  const backend: MediTrackBackend = await createApp({
    NODE_ENV: 'test',
    MONGODB_URI: process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017',
    MONGODB_DB: testDatabaseName,
    STORAGE_DIR: tmpStorage,
  });

  const server = backend.app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await backend.dbClient.db.dropDatabase();
    await backend.close();
    fs.rmSync(tmpStorage, { recursive: true, force: true });
  });

  await t.test('Health endpoint reports ok and connected DB', async () => {
    const res = await requestJson(baseUrl, 'GET', '/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.db, 'connected');
  });

  await t.test('Auth enforces MFA for clinical/admin roles, refresh rotation, and duplicate check', async () => {
    const docNoMfa = await loginAs(baseUrl, 'dr.kulkarni@stjohns.org', 'Doctor@123', 'doctor');
    assert.equal(docNoMfa.status, 401);
    assert.equal(docNoMfa.body.code, 'MFA_REQUIRED');

    const patLogin = await loginAs(baseUrl, 'MT-2026-048192', 'Patient@123', 'patient');
    assert.equal(patLogin.status, 200);
    assert.equal(patLogin.body.data?.user.muhid, 'MT-2026-048192');

    // Refresh token rotation
    const refresh1 = await requestJson<{ accessToken: string; refreshToken: string }>(
      baseUrl,
      'POST',
      '/api/v1/auth/refresh',
      { body: { refreshToken: patLogin.body.data!.refreshToken } }
    );
    assert.equal(refresh1.status, 200);
    assert.ok(refresh1.body.data?.refreshToken);

    // Reusing rotated token fails
    const reuse = await requestJson(baseUrl, 'POST', '/api/v1/auth/refresh', {
      body: { refreshToken: patLogin.body.data!.refreshToken },
    });
    assert.equal(reuse.status, 401);
    assert.equal(reuse.body.code, 'INVALID_REFRESH_TOKEN');

    // Register new patient + duplicate check
    const reg = await requestJson<{ muhid: string; patient: { name: string } }>(
      baseUrl,
      'POST',
      '/api/v1/auth/register-patient',
      {
        body: {
          name: 'Kavya Nair',
          email: 'kavya.nair@example.in',
          dob: '1994-08-18',
          bloodGroup: 'B+ Positive',
          allergies: 'Peanuts',
        },
      }
    );
    assert.equal(reg.status, 201);
    assert.match(reg.body.data!.muhid, /^MT-\d{4}-\d{6}$/);

    // Duplicate (name + dob) conflict
    const dup = await requestJson(baseUrl, 'POST', '/api/v1/auth/register-patient', {
      body: {
        name: 'Kavya Nair',
        email: 'kavya.other@example.in',
        dob: '1994-08-18',
        bloodGroup: 'B+ Positive',
      },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.code, 'DUPLICATE_IDENTITY_CONFLICT');

    // Account recovery preserves MUHID
    const rec = await requestJson<{ muhidPreserved: boolean }>(
      baseUrl,
      'POST',
      '/api/v1/auth/recover',
      { body: { email: 'aarav.sharma@example.in' } }
    );
    assert.equal(rec.status, 200);
    assert.equal(rec.body.data?.muhidPreserved, true);
  });

  await t.test('Consent gate blocks MUHID-only lookup, scopes approved records, and revokes immediately', async () => {
    const fortisDoc = await loginAs(
      baseUrl,
      'dr.nair@fortis.org',
      'Doctor@123',
      'doctor',
      '482910'
    );
    const patLogin = await loginAs(baseUrl, 'MT-2026-048192', 'Patient@123', 'patient');
    const fortisToken = fortisDoc.body.data!.accessToken;
    const patToken = patLogin.body.data!.accessToken;

    // Without consent, knowing MUHID reveals zero clinical records
    const beforeLookup = await requestJson<{ consentActive: boolean; records: unknown[]; patientSummary: unknown }>(
      baseUrl,
      'GET',
      '/api/v1/doctor/patients/MT-2026-048192',
      { token: fortisToken }
    );
    assert.equal(beforeLookup.status, 200);
    assert.equal(beforeLookup.body.data?.consentActive, false);
    assert.equal(beforeLookup.body.data?.records.length, 0);
    assert.equal(beforeLookup.body.data?.patientSummary, null);

    // Patient approves existing pending request CREQ-01 (Fortis Cardiology: allowedCategories=['lab','prescription'])
    const approve = await requestJson<{ grant: { id: string } }>(
      baseUrl,
      'POST',
      '/api/v1/consents/requests/CREQ-01/approve',
      { token: patToken }
    );
    assert.equal(approve.status, 200);
    const grantId = approve.body.data!.grant.id;

    // Now Fortis doctor receives ONLY lab & prescription records
    const afterLookup = await requestJson<{
      consentActive: boolean;
      records: Array<{ category: string }>;
    }>(baseUrl, 'GET', '/api/v1/doctor/patients/MT-2026-048192', { token: fortisToken });
    assert.equal(afterLookup.status, 200);
    assert.equal(afterLookup.body.data?.consentActive, true);
    assert.ok(afterLookup.body.data!.records.length > 0);
    assert.ok(
      afterLookup.body.data!.records.every(
        (r) => r.category === 'lab' || r.category === 'prescription'
      )
    );

    // Patient revokes grant -> immediate lock
    const revoke = await requestJson(
      baseUrl,
      'POST',
      `/api/v1/consents/grants/${grantId}/revoke`,
      { token: patToken }
    );
    assert.equal(revoke.status, 200);

    const revokedLookup = await requestJson<{ consentActive: boolean; records: unknown[] }>(
      baseUrl,
      'GET',
      '/api/v1/doctor/patients/MT-2026-048192',
      { token: fortisToken }
    );
    assert.equal(revokedLookup.body.data?.consentActive, false);
    assert.equal(revokedLookup.body.data?.records.length, 0);

    // Record-specific grant limits doctor to ONLY REC-2026-5503
    const specificGrant = await requestJson<{ grant: { id: string } }>(
      baseUrl,
      'POST',
      '/api/v1/consents/grants',
      {
        token: patToken,
        body: {
          recipientLabel: 'Dr. Meera Nair · Fortis Memorial Hospital',
          tenantId: 'TENANT-BLR-021',
          scopeLabel: 'Record REC-2026-5503',
          allowedCategories: ['discharge'],
          recordId: 'REC-2026-5503',
          windowLabel: '24h window',
        },
      }
    );
    assert.equal(specificGrant.status, 201);

    const specificLookup = await requestJson<{
      consentActive: boolean;
      records: Array<{ id: string }>;
    }>(baseUrl, 'GET', '/api/v1/doctor/patients/MT-2026-048192', { token: fortisToken });
    assert.equal(specificLookup.body.data?.consentActive, true);
    assert.deepEqual(
      specificLookup.body.data?.records.map((r) => r.id),
      ['REC-2026-5503']
    );

    // Revoke all clears remaining active grants for Fortis
    const revokeAll = await requestJson<{ revokedCount: number }>(
      baseUrl,
      'POST',
      '/api/v1/consents/grants/revoke-all',
      { token: patToken }
    );
    assert.equal(revokeAll.status, 200);
    assert.ok(revokeAll.body.data!.revokedCount >= 1);

    // Re-grant St. John's active consent so subsequent prescription tests remain authorized
    await requestJson(baseUrl, 'POST', '/api/v1/consents/grants', {
      token: patToken,
      body: {
        recipientLabel: "Dr. Arvind Kulkarni · St. John's Medical Center",
        tenantId: 'TENANT-BLR-014',
        scopeLabel: 'Pulmonology Consults, Lab Reports & Prescriptions',
        allowedCategories: ['consultation', 'lab', 'prescription', 'discharge'],
        windowLabel: '7d window',
      },
    });

    // Record-specific grant for Fortis MUST NOT authorize writing a new prescription
    const fortisRecordOnlyGrant = await requestJson<{ grant: { id: string } }>(
      baseUrl,
      'POST',
      '/api/v1/consents/grants',
      {
        token: patToken,
        body: {
          recipientLabel: 'Dr. Meera Nair · Fortis Memorial Hospital',
          tenantId: 'TENANT-BLR-021',
          scopeLabel: 'Single Record REC-2026-5503',
          allowedCategories: ['prescription', 'discharge'],
          recordId: 'REC-2026-5503',
          windowLabel: '24h window',
        },
      }
    );
    const rxWithRecordOnly = await requestJson(baseUrl, 'POST', '/api/v1/prescriptions', {
      token: fortisToken,
      body: {
        patientMuhid: 'MT-2026-048192',
        diagnosis: 'Unauthorized Write Attempt',
        medicines: [{ name: 'Test', dosage: '1mg', frequency: 'OD', duration: '1d' }],
      },
    });
    assert.equal(rxWithRecordOnly.status, 403);
    assert.equal(rxWithRecordOnly.body.code, 'CONSENT_REQUIRED');

    await requestJson(
      baseUrl,
      'POST',
      `/api/v1/consents/grants/${fortisRecordOnlyGrant.body.data!.grant.id}/revoke`,
      { token: patToken }
    );
  });

  await t.test('RBAC and multi-tenant isolation prevent cross-tenant & admin clinical access', async () => {
    const adminLogin = await loginAs(
      baseUrl,
      'secops@meditrack.in',
      'Admin@123',
      'admin',
      '482910'
    );
    const pendingDoc = await loginAs(
      baseUrl,
      'dr.deshmukh@fortis.org',
      'Doctor@123',
      'doctor',
      '482910'
    );
    const fortisHosp = await loginAs(
      baseUrl,
      'ops@fortis.org',
      'Hospital@123',
      'hospital',
      '482910'
    );

    // Admin has no default clinical access
    const adminRecords = await requestJson(baseUrl, 'GET', '/api/v1/records', {
      token: adminLogin.body.data!.accessToken,
    });
    assert.equal(adminRecords.status, 403);

    // Pending doctor cannot look up patients
    const pendingLookup = await requestJson(
      baseUrl,
      'GET',
      '/api/v1/doctor/patients/MT-2026-048192',
      { token: pendingDoc.body.data!.accessToken }
    );
    assert.equal(pendingLookup.status, 403);
    assert.equal(pendingLookup.body.code, 'DOCTOR_NOT_VERIFIED');

    // Fortis Hospital cannot acknowledge St. John's Emergency SOS (SOS-2026-091)
    const crossSosAck = await requestJson(
      baseUrl,
      'POST',
      '/api/v1/sos/SOS-2026-091/acknowledge',
      { token: fortisHosp.body.data!.accessToken }
    );
    assert.equal(crossSosAck.status, 403);
  });

  await t.test('Versioned prescriptions write atomically and preserve correction history', async () => {
    const stJohnsDoc = await loginAs(
      baseUrl,
      'dr.kulkarni@stjohns.org',
      'Doctor@123',
      'doctor',
      '482910'
    );
    const docToken = stJohnsDoc.body.data!.accessToken;

    const createRx = await requestJson<{
      prescription: { id: string; version: number; versionHistory: unknown[] };
      timelineRecords: unknown[];
    }>(baseUrl, 'POST', '/api/v1/prescriptions', {
      token: docToken,
      headers: { 'Idempotency-Key': 'rx-idem-001' },
      body: {
        patientMuhid: 'MT-2026-048192',
        diagnosis: 'Allergic Rhinitis',
        followUpDate: '2026-12-30',
        medicines: [
          {
            name: 'Fluticasone Spray',
            dosage: '50 mcg',
            frequency: 'Once daily',
            duration: '14 days',
            instructions: '1 spray per nostril',
          },
        ],
        clinicalNotes: 'Monitor symptoms.',
      },
    });
    assert.equal(createRx.status, 201);
    assert.equal(createRx.body.data!.prescription.version, 1);
    assert.equal(createRx.body.data!.timelineRecords.length, 2);

    // Idempotent retry returns same prescription without duplicating
    const retryRx = await requestJson<{ prescription: { id: string } }>(
      baseUrl,
      'POST',
      '/api/v1/prescriptions',
      {
        token: docToken,
        headers: { 'Idempotency-Key': 'rx-idem-001' },
        body: {
          patientMuhid: 'MT-2026-048192',
          diagnosis: 'Allergic Rhinitis',
          medicines: [
            {
              name: 'Fluticasone Spray',
              dosage: '50 mcg',
              frequency: 'Once daily',
              duration: '14 days',
            },
          ],
        },
      }
    );
    assert.equal(retryRx.body.data!.prescription.id, createRx.body.data!.prescription.id);

    // Correction increments version and retains v1
    const corrected = await requestJson<{
      prescription: { version: number; versionHistory: Array<{ version: number; note: string }> };
    }>(baseUrl, 'PATCH', `/api/v1/prescriptions/${createRx.body.data!.prescription.id}`, {
      token: docToken,
      body: {
        correctionNote: 'Adjusted duration to 21 days.',
        medicines: [
          {
            name: 'Fluticasone Spray',
            dosage: '50 mcg',
            frequency: 'Once daily',
            duration: '21 days',
            instructions: '1 spray per nostril',
          },
        ],
      },
    });
    assert.equal(corrected.status, 200);
    assert.equal(corrected.body.data!.prescription.version, 2);
    assert.equal(corrected.body.data!.prescription.versionHistory.length, 2);
  });

  await t.test('Report upload enters quarantine, scans via outbox worker, encrypts & serves via signed token', async () => {
    const patLogin = await loginAs(baseUrl, 'MT-2026-048192', 'Patient@123', 'patient');
    const patToken = patLogin.body.data!.accessToken;

    // Invalid magic bytes rejected
    const badUpload = await requestJson(baseUrl, 'POST', '/api/v1/reports', {
      token: patToken,
      body: {
        fileName: 'fake.pdf',
        category: 'Laboratory Result',
        facility: 'Test Lab',
        contentBase64: Buffer.from('NOT_A_PDF_HEADER').toString('base64'),
      },
    });
    assert.equal(badUpload.status, 400);

    // Valid PDF upload
    const pdfPayload = Buffer.from('%PDF-1.4\nMediTrack Real Encrypted Report\n', 'utf8');
    const goodUpload = await requestJson<{
      report: { id: string; verificationStatus: string };
    }>(baseUrl, 'POST', '/api/v1/reports', {
      token: patToken,
      body: {
        fileName: 'HbA1c_Dec2026.pdf',
        category: 'Laboratory Result',
        facility: 'Apollo Diagnostics',
        contentBase64: pdfPayload.toString('base64'),
      },
    });
    assert.equal(goodUpload.status, 201);
    assert.equal(goodUpload.body.data!.report.verificationStatus, 'Quarantine Scanning');
    const reportId = goodUpload.body.data!.report.id;

    // Cannot download while in quarantine
    const blockedDl = await requestJson(
      baseUrl,
      'POST',
      `/api/v1/reports/${reportId}/download-token`,
      { token: patToken }
    );
    assert.equal(blockedDl.status, 403);
    assert.equal(blockedDl.body.code, 'REPORT_IN_QUARANTINE');

    // Run outbox scanner worker
    const processed = await backend.worker.runOnce();
    assert.ok(processed >= 1);

    // Now download token succeeds and returns decrypted original bytes
    const dlTokenRes = await requestJson<{ downloadUrl: string }>(
      baseUrl,
      'POST',
      `/api/v1/reports/${reportId}/download-token`,
      { token: patToken }
    );
    assert.equal(dlTokenRes.status, 200);

    const fileRes = await fetch(`${baseUrl}${dlTokenRes.body.data!.downloadUrl}`);
    assert.equal(fileRes.status, 200);
    const downloadedBuf = Buffer.from(await fileRes.arrayBuffer());
    assert.deepEqual(downloadedBuf, pdfPayload);
  });

  await t.test('Appointments, Emergency SOS, Admin Governance, and Audit Hash Chain work end-to-end', async () => {
    const patLogin = await loginAs(baseUrl, 'MT-2026-048192', 'Patient@123', 'patient');
    const stJohnsHosp = await loginAs(
      baseUrl,
      'ops@stjohns.org',
      'Hospital@123',
      'hospital',
      '482910'
    );
    const adminLogin = await loginAs(
      baseUrl,
      'secops@meditrack.in',
      'Admin@123',
      'admin',
      '482910'
    );

    const patToken = patLogin.body.data!.accessToken;
    const hospToken = stJohnsHosp.body.data!.accessToken;
    const adminToken = adminLogin.body.data!.accessToken;

    // Book & cancel appointment
    const booked = await requestJson<{ appointment: { id: string; status: string } }>(
      baseUrl,
      'POST',
      '/api/v1/appointments',
      {
        token: patToken,
        body: {
          specialty: 'Cardiology',
          doctorOption: 'Dr. Meera Nair · Fortis Memorial',
          date: '2026-12-20',
          slot: '11:00',
        },
      }
    );
    assert.equal(booked.status, 201);
    const cancelled = await requestJson<{ appointment: { status: string } }>(
      baseUrl,
      'POST',
      `/api/v1/appointments/${booked.body.data!.appointment.id}/cancel`,
      { token: patToken }
    );
    assert.equal(cancelled.body.data!.appointment.status, 'Cancelled');

    // SOS dispatch & hospital acknowledgement
    const sosRes = await requestJson<{ sos: { id: string; tenantId: string } }>(
      baseUrl,
      'POST',
      '/api/v1/sos',
      {
        token: patToken,
        body: { receivingHospital: "St. John's Medical Center — Emergency Dept" },
      }
    );
    assert.equal(sosRes.status, 201);
    assert.equal(sosRes.body.data!.sos.tenantId, 'TENANT-BLR-014');

    const ackRes = await requestJson<{ sos: { status: string } }>(
      baseUrl,
      'POST',
      `/api/v1/sos/${sosRes.body.data!.sos.id}/acknowledge`,
      { token: hospToken }
    );
    assert.equal(ackRes.status, 200);
    assert.equal(ackRes.body.data!.sos.status, 'Acknowledged');

    // Admin verifies DOC-03 and approves HOSP-02
    const verifyDoc = await requestJson<{ doctor: { status: string } }>(
      baseUrl,
      'PATCH',
      '/api/v1/admin/doctors/DOC-03/status',
      { token: adminToken, body: { status: 'Active' } }
    );
    assert.equal(verifyDoc.status, 200);
    assert.equal(verifyDoc.body.data!.doctor.status, 'Active');

    const auditOverview = await requestJson<{
      integrity: { valid: boolean; checkedCount: number };
    }>(baseUrl, 'GET', '/api/v1/admin/overview', { token: adminToken });
    assert.equal(auditOverview.status, 200);
    assert.equal(auditOverview.body.data!.integrity.valid, true);
    assert.ok(auditOverview.body.data!.integrity.checkedCount > 5);

    // Tamper detection check
    await backend.dbClient.db
      .collection('audit_logs')
      .updateOne({ id: 'AUD-102' }, { $set: { outcome: 'Allowed' } });
    assert.equal((await backend.auditRepo.verifyChain()).valid, false);
  });

  await t.test('Cursor pagination, linkedRecordId report download, cookie refresh, and tenant suspension enforcement', async () => {
    const patLogin = await loginAs(baseUrl, 'MT-2026-048192', 'Patient@123', 'patient');
    const patToken = patLogin.body.data!.accessToken;

    // Cursor pagination on /records
    const page1 = await requestJson<{
      records: Array<{ id: string }>;
      total: number;
      nextCursor: string | null;
    }>(baseUrl, 'GET', '/api/v1/records?limit=2', { token: patToken });
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data!.records.length, 2);
    assert.ok(page1.body.data!.nextCursor);

    const page2 = await requestJson<{
      records: Array<{ id: string }>;
      nextCursor: string | null;
    }>(baseUrl, 'GET', `/api/v1/records?limit=2&cursor=${page1.body.data!.nextCursor}`, {
      token: patToken,
    });
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data!.records.length, 2);
    assert.notEqual(page2.body.data!.records[0].id, page1.body.data!.records[0].id);

    // Request download token using linkedRecordId REC-2026-8841
    const dlByRec = await requestJson<{ downloadUrl: string }>(
      baseUrl,
      'POST',
      '/api/v1/reports/REC-2026-8841/download-token',
      { token: patToken }
    );
    assert.equal(dlByRec.status, 200);

    // HttpOnly cookie refresh check
    const rawLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'MT-2026-048192',
        password: 'Patient@123',
        role: 'patient',
      }),
    });
    const setCookie = rawLogin.headers.get('set-cookie') ?? '';
    assert.ok(setCookie.includes('meditrack_refresh='));
    assert.ok(setCookie.includes('HttpOnly'));

    const cookiePair = setCookie.split(';')[0];
    const cookieRefresh = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookiePair },
    });
    assert.equal(cookieRefresh.status, 200);

    // Suspending a hospital tenant immediately blocks its doctor & ops tokens
    const fortisDoc = await loginAs(
      baseUrl,
      'dr.nair@fortis.org',
      'Doctor@123',
      'doctor',
      '482910'
    );
    const adminLogin = await loginAs(
      baseUrl,
      'secops@meditrack.in',
      'Admin@123',
      'admin',
      '482910'
    );

    const suspendRes = await requestJson(
      baseUrl,
      'PATCH',
      '/api/v1/admin/hospitals/HOSP-03/status',
      { token: adminLogin.body.data!.accessToken, body: { status: 'Suspended' } }
    );
    assert.equal(suspendRes.status, 200);

    const blockedFortisDoc = await requestJson(
      baseUrl,
      'GET',
      '/api/v1/doctor/patients/MT-2026-048192',
      { token: fortisDoc.body.data!.accessToken }
    );
    assert.equal(blockedFortisDoc.status, 403);
    assert.equal(blockedFortisDoc.body.code, 'TENANT_NOT_ACTIVE');
  });
});
