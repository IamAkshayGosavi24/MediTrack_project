import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { PatientRepository } from '../repositories/patient.repository';
import { PrescriptionRepository } from '../repositories/prescription.repository';
import { RecordRepository } from '../repositories/record.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { MedicalRecord, Prescription, PrescriptionMedicine } from '../types';
import { AccessTokenPayload } from '../utils/crypto';
import { formatDisplayDate, formatTimestampNow } from '../utils/dates';
import { badRequest, forbidden, notFound } from '../utils/errors';
import { assertIsoDate, assertMuhid, assertNonEmptyString } from '../utils/validation';
import { ConsentService } from './consent.service';

function validateMedicines(raw: unknown): PrescriptionMedicine[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) {
    throw badRequest('Validation failed', [
      { field: 'medicines', message: 'At least 1 medicine (max 20) is required' },
    ]);
  }
  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw badRequest('Validation failed', [
        { field: `medicines[${idx}]`, message: 'Medicine entry must be an object' },
      ]);
    }
    const m = item as Record<string, unknown>;
    return {
      name: assertNonEmptyString(m.name, `medicines[${idx}].name`, 1, 120),
      dosage: assertNonEmptyString(m.dosage, `medicines[${idx}].dosage`, 1, 80),
      frequency: assertNonEmptyString(m.frequency, `medicines[${idx}].frequency`, 1, 100),
      duration: assertNonEmptyString(m.duration, `medicines[${idx}].duration`, 1, 80),
      instructions:
        typeof m.instructions === 'string' ? m.instructions.trim().slice(0, 300) : '',
    };
  });
}

export class PrescriptionService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly rxRepo: PrescriptionRepository,
    private readonly recordRepo: RecordRepository,
    private readonly patientRepo: PatientRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly consentService: ConsentService,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  async listForPatient(patientMuhid: string): Promise<Prescription[]> {
    return this.rxRepo.listByPatient(patientMuhid);
  }

  async createPrescription(
    doctorUser: AccessTokenPayload,
    input: {
      patientMuhid: unknown;
      diagnosis: unknown;
      followUpDate?: unknown;
      medicines: unknown;
      clinicalNotes?: unknown;
      idempotencyKey?: string;
    }
  ): Promise<{ prescription: Prescription; timelineRecords: MedicalRecord[] }> {
    if (!doctorUser.tenantId || !doctorUser.doctorId) {
      throw forbidden('Verified doctor tenant membership required');
    }

    if (input.idempotencyKey) {
      const existing = await this.rxRepo.findByIdempotencyKey(input.idempotencyKey);
      if (existing) {
        return { prescription: existing, timelineRecords: [] };
      }
    }

    const muhid = assertMuhid(input.patientMuhid, 'patientMuhid');
    const patient = await this.patientRepo.findByMuhid(muhid);
    if (!patient) throw notFound(`Patient ${muhid} not found`);

    // Enforce active non-record-scoped consent covering prescriptions or consultations
    const activeConsent =
      await this.consentService.evaluateDoctorAccess(patient.muhid, doctorUser.tenantId, {
        category: 'prescription',
      }) ??
      await this.consentService.evaluateDoctorAccess(patient.muhid, doctorUser.tenantId, {
        category: 'consultation',
      });
    if (!activeConsent) {
      await this.auditRepo.append({
        event: 'PrescriptionWriteBlockedNoConsent',
        actorTenant: `${doctorUser.tenantId} → ${patient.muhid}`,
        outcome: 'Blocked',
        actorUserId: doctorUser.sub,
        tenantId: doctorUser.tenantId,
        patientMuhid: patient.muhid,
      });
      throw forbidden(
        'Patient consent is required before issuing clinical diagnoses or prescriptions',
        'CONSENT_REQUIRED'
      );
    }

    const diagnosis = assertNonEmptyString(input.diagnosis, 'diagnosis', 3, 300);
    const followUpIso =
      typeof input.followUpDate === 'string' && input.followUpDate.trim()
        ? assertIsoDate(input.followUpDate, 'followUpDate', true)
        : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const medicines = validateMedicines(input.medicines);
    const clinicalNotes =
      typeof input.clinicalNotes === 'string' ? input.clinicalNotes.trim().slice(0, 1000) : '';

    const [doctor, hospital] = await Promise.all([
      this.tenantRepo.findDoctorById(doctorUser.doctorId),
      this.tenantRepo.findHospitalByTenantId(doctorUser.tenantId),
    ]);
    if (!doctor || !hospital) {
      throw forbidden('Doctor or hospital tenant record missing');
    }

    const year = new Date().getUTCFullYear();
    const suffix = `${crypto.randomInt(1000, 9999)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const rxId = `RX-${year}-${suffix}`;
    const recId = `REC-${year}-${suffix}`;
    const dateDisplay = formatDisplayDate();
    const isoDate = new Date().toISOString().slice(0, 10);
    const followUpDisplay = formatDisplayDate(followUpIso);
    const title = diagnosis.split('—')[0].trim() || 'Clinical Prescription';
    const medSummary = medicines
      .map((m) => `${m.name} ${m.dosage}: ${m.frequency} for ${m.duration}`)
      .join('. ');

    return this.client.transaction(async () => {
      const prescription = await this.rxRepo.createWithVersion(
        {
          id: rxId,
          patientMuhid: patient.muhid,
          title,
          status: 'Active',
          version: 1,
          doctorId: doctor.id,
          doctorName: doctor.name,
          doctorSpecialty: doctor.department,
          hospital: hospital.name,
          tenantId: hospital.tenantId,
          issuedDate: dateDisplay,
          followUpDate: followUpDisplay,
          diagnosis,
          clinicalNotes,
          medicines,
        },
        {
          version: 1,
          updatedAt: formatTimestampNow().slice(0, 16),
          updatedBy: doctor.name,
          note: 'Finalized and published to patient timeline.',
        },
        input.idempotencyKey
      );

      const rxRecord: MedicalRecord = {
        id: rxId,
        patientMuhid: patient.muhid,
        category: 'prescription',
        icon: 'prescriptions',
        title,
        dateDisplay,
        isoDate,
        hospital: hospital.name,
        tenantId: hospital.tenantId,
        doctor: `${doctor.name} (${doctor.department})`,
        doctorLine: `${doctor.name} · ${hospital.name}`,
        verificationStatus: 'Provider Verified',
        summary: `${diagnosis}. ${medSummary}. ${clinicalNotes}`.trim(),
        fileName: `Prescription_${rxId.replace(/-/g, '')}.pdf`,
        scanStatus: 'Encrypted S3 · Clean',
        prescriptionId: rxId,
        version: 1,
      };

      const consultRecord: MedicalRecord = {
        id: recId,
        patientMuhid: patient.muhid,
        category: 'consultation',
        icon: 'stethoscope',
        title: `Consultation · ${title}`,
        dateDisplay,
        isoDate,
        hospital: hospital.name,
        tenantId: hospital.tenantId,
        doctor: `${doctor.name} (${doctor.department})`,
        doctorLine: `${doctor.name} · ${hospital.name}`,
        verificationStatus: 'Provider Verified',
        summary: `Diagnosis: ${diagnosis}. ${clinicalNotes} Follow-up scheduled ${followUpDisplay}.`.trim(),
        fileName: `Consult_${recId.replace(/-/g, '')}.pdf`,
        scanStatus: 'Encrypted S3 · Clean',
        version: 1,
      };

      await this.recordRepo.create(rxRecord);
      await this.recordRepo.create(consultRecord);
      await this.tenantRepo.incrementVerifiedRecordsCount(hospital.tenantId, 2);

      await this.auditRepo.append({
        event: 'PrescriptionCreated',
        actorTenant: `${hospital.tenantId} → ${patient.muhid} (${rxId})`,
        outcome: 'Allowed',
        actorUserId: doctorUser.sub,
        tenantId: hospital.tenantId,
        patientMuhid: patient.muhid,
      });

      await this.outboxRepo.enqueue('PrescriptionCreated', {
        prescriptionId: rxId,
        patientMuhid: patient.muhid,
        tenantId: hospital.tenantId,
      });

      return {
        prescription,
        timelineRecords: [rxRecord, consultRecord],
      };
    });
  }

  async correctPrescription(
    doctorUser: AccessTokenPayload,
    prescriptionId: string,
    input: {
      diagnosis?: unknown;
      followUpDate?: unknown;
      medicines?: unknown;
      clinicalNotes?: unknown;
      correctionNote: unknown;
    }
  ): Promise<Prescription> {
    if (!doctorUser.tenantId || !doctorUser.doctorId) {
      throw forbidden('Verified doctor tenant membership required');
    }

    const existing = await this.rxRepo.findById(prescriptionId);
    if (!existing) throw notFound('Prescription not found');
    if (existing.tenantId !== doctorUser.tenantId) {
      throw forbidden('Cannot correct a prescription from another hospital tenant');
    }

    const activeConsent =
      await this.consentService.evaluateDoctorAccess(existing.patientMuhid, doctorUser.tenantId, {
        category: 'prescription',
      }) ??
      await this.consentService.evaluateDoctorAccess(existing.patientMuhid, doctorUser.tenantId, {
        category: 'consultation',
      });
    if (!activeConsent) {
      throw forbidden('Active patient consent is required to issue a correction', 'CONSENT_REQUIRED');
    }

    const correctionNote = assertNonEmptyString(input.correctionNote, 'correctionNote', 3, 300);
    const diagnosis =
      input.diagnosis !== undefined
        ? assertNonEmptyString(input.diagnosis, 'diagnosis', 3, 300)
        : existing.diagnosis;
    const followUpDate =
      typeof input.followUpDate === 'string' && input.followUpDate.trim()
        ? formatDisplayDate(assertIsoDate(input.followUpDate, 'followUpDate', true))
        : existing.followUpDate;
    const medicines =
      input.medicines !== undefined ? validateMedicines(input.medicines) : existing.medicines;
    const clinicalNotes =
      typeof input.clinicalNotes === 'string'
        ? input.clinicalNotes.trim().slice(0, 1000)
        : existing.clinicalNotes;

    const doctor = await this.tenantRepo.findDoctorById(doctorUser.doctorId);
    const nextVersion = existing.version + 1;

    return this.client.transaction(async () => {
      const updated = await this.rxRepo.appendCorrectionVersion(existing.id, {
        diagnosis,
        followUpDate,
        clinicalNotes,
        medicines,
        nextVersion,
        versionEntry: {
          version: nextVersion,
          updatedAt: formatTimestampNow().slice(0, 16),
          updatedBy: doctor?.name ?? doctorUser.name,
          note: correctionNote,
        },
      });

      await this.auditRepo.append({
        event: 'PrescriptionCorrected',
        actorTenant: `${doctorUser.tenantId} → ${existing.patientMuhid} (${existing.id} v${nextVersion})`,
        outcome: 'Allowed',
        actorUserId: doctorUser.sub,
        tenantId: doctorUser.tenantId,
        patientMuhid: existing.patientMuhid,
      });

      return updated;
    });
  }
}
