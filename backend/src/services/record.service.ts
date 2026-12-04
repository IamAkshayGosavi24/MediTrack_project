import { RECORD_CATEGORIES, RecordCategory } from '../constants/domain';
import { AuditRepository } from '../repositories/audit.repository';
import { ConsentRepository } from '../repositories/consent.repository';
import { PatientRepository } from '../repositories/patient.repository';
import { RecordRepository } from '../repositories/record.repository';
import { AccessTokenPayload } from '../utils/crypto';
import { forbidden, notFound } from '../utils/errors';
import { assertEnum, assertMuhid } from '../utils/validation';
import { ConsentService } from './consent.service';

export class RecordService {
  constructor(
    private readonly recordRepo: RecordRepository,
    private readonly patientRepo: PatientRepository,
    private readonly consentRepo: ConsentRepository,
    private readonly consentService: ConsentService,
    private readonly auditRepo: AuditRepository
  ) {}

  async listForPatient(
    patientMuhid: string,
    query: {
      category?: string;
      q?: string;
      sort?: string;
      hospital?: string;
      doctor?: string;
      limit?: number;
      cursor?: string;
    }
  ) {
    const category =
      query.category && query.category !== 'all'
        ? assertEnum(query.category, RECORD_CATEGORIES, 'category')
        : 'all';
    const sort = query.sort === 'oldest' ? 'oldest' : 'newest';
    const all = await this.recordRepo.listByPatient(patientMuhid, {
      category: category as RecordCategory | 'all',
      query: query.q,
      sort,
      hospital: query.hospital,
      doctor: query.doctor,
    });

    const total = all.length;
    if (query.limit && query.limit > 0) {
      const limit = Math.min(100, query.limit);
      const startIndex = query.cursor
        ? Math.max(0, all.findIndex((r) => r.id === query.cursor) + 1)
        : 0;
      const page = all.slice(startIndex, startIndex + limit);
      const nextCursor =
        startIndex + limit < total && page.length > 0 ? page[page.length - 1].id : null;
      return { records: page, total, nextCursor };
    }

    return { records: all, total, nextCursor: null };
  }

  async getRecordForPatient(patientMuhid: string, recordId: string) {
    const rec = await this.recordRepo.findById(recordId);
    if (!rec) throw notFound('Medical record not found');
    if (rec.patientMuhid.toUpperCase() !== patientMuhid.toUpperCase()) {
      throw forbidden('Cannot access records belonging to another patient');
    }
    return rec;
  }

  /**
   * Doctor cross-hospital history lookup (BR-003, BR-004).
   * Knowing MUHID alone NEVER discloses clinical history.
   */
  async lookupPatientForDoctor(doctorUser: AccessTokenPayload, rawMuhid: string) {
    const muhid = assertMuhid(rawMuhid, 'muhid');
    const tenantId = doctorUser.tenantId;
    if (!tenantId) throw forbidden('Active tenant context required');

    const patient = await this.patientRepo.findByMuhid(muhid);
    if (!patient) {
      await this.auditRepo.append({
        event: 'MuhidLookupFailed',
        actorTenant: `${muhid} → ${tenantId}`,
        outcome: 'Blocked',
        actorUserId: doctorUser.sub,
        tenantId,
        patientMuhid: muhid,
      });
      return {
        found: false,
        consentActive: false,
        grant: null,
        patientSummary: null,
        records: [],
      };
    }

    const activeGrants = await this.consentRepo.findActiveGrantsForTenant(
      patient.muhid,
      tenantId
    );
    if (activeGrants.length === 0) {
      await this.auditRepo.append({
        event: 'ClinicalReadBlockedNoConsent',
        actorTenant: `${patient.muhid} ← ${tenantId}`,
        outcome: 'Blocked',
        actorUserId: doctorUser.sub,
        tenantId,
        patientMuhid: patient.muhid,
      });
      return {
        found: true,
        consentActive: false,
        grant: null,
        patientSummary: null,
        records: [],
      };
    }

    const allRecords = await this.recordRepo.listByPatient(patient.muhid, { sort: 'newest' });
    const permittedRecords = allRecords.filter((rec) =>
      this.consentService.isRecordPermittedByGrants(activeGrants, rec.id, rec.category)
    );

    await this.auditRepo.append({
      event: 'ClinicalHistoryAccessed',
      actorTenant: `${tenantId} → ${patient.muhid} (${permittedRecords.length} records)`,
      outcome: 'Allowed',
      actorUserId: doctorUser.sub,
      tenantId,
      patientMuhid: patient.muhid,
    });

    return {
      found: true,
      consentActive: true,
      grant: activeGrants[0],
      patientSummary: {
        muhid: patient.muhid,
        name: patient.name,
        ageGender: patient.ageGender,
        bloodGroup: patient.bloodGroup,
        allergies: patient.allergies,
      },
      records: permittedRecords,
    };
  }
}
