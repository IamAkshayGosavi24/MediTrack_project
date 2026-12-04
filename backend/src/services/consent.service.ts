import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { RECORD_CATEGORIES, RecordCategory } from '../constants/domain';
import { AuditRepository } from '../repositories/audit.repository';
import { ConsentRepository } from '../repositories/consent.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { PatientRepository } from '../repositories/patient.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { ConsentGrant, ConsentRequest } from '../types';
import { AccessTokenPayload } from '../utils/crypto';
import { computeExpiryFromWindow } from '../utils/dates';
import { forbidden, notFound } from '../utils/errors';
import {
  assertEnumArray,
  assertMuhid,
  assertNonEmptyString,
} from '../utils/validation';

export class ConsentService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly consentRepo: ConsentRepository,
    private readonly patientRepo: PatientRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  async getPatientConsents(patientMuhid: string) {
    const [requests, grants] = await Promise.all([
      this.consentRepo.listRequestsForPatient(patientMuhid),
      this.consentRepo.listGrantsForPatient(patientMuhid),
    ]);
    const pendingCount = requests.filter((r) => r.status === 'Pending').length;
    return { requests, grants, pendingCount };
  }

  /**
   * Synchronous, fail-closed policy evaluation.
   * Never cached; evaluates live DB state on every clinical request.
   */
  async evaluateDoctorAccess(
    patientMuhid: string,
    tenantId: string,
    opts: { category?: RecordCategory; recordId?: string } = {}
  ): Promise<ConsentGrant | null> {
    const activeGrants = await this.consentRepo.findActiveGrantsForTenant(patientMuhid, tenantId);
    for (const grant of activeGrants) {
      if (grant.recordId) {
        if (!opts.recordId || grant.recordId !== opts.recordId) {
          continue;
        }
      }
      if (opts.category && !grant.allowedCategories.includes(opts.category)) {
        continue;
      }
      return grant;
    }
    return null;
  }

  isRecordPermittedByGrants(
    grants: ConsentGrant[],
    recordId: string,
    category: RecordCategory
  ): boolean {
    return grants.some((g) => {
      if (g.recordId && g.recordId !== recordId) return false;
      return g.allowedCategories.includes(category);
    });
  }

  async requestPatientConsent(
    doctorUser: AccessTokenPayload,
    input: {
      patientMuhid: unknown;
      windowLabel?: unknown;
      scopeLabel?: unknown;
      allowedCategories?: unknown;
    }
  ): Promise<{ request?: ConsentRequest; alreadyPending: boolean; message: string }> {
    const muhid = assertMuhid(input.patientMuhid, 'patientMuhid');
    const tenantId = doctorUser.tenantId;
    if (!tenantId || !doctorUser.doctorId) {
      throw forbidden('Verified tenant clinician identity required');
    }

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
      throw notFound(`No patient found with MUHID ${muhid}.`);
    }

    const existingPending = await this.consentRepo.findPendingRequestForTenant(muhid, tenantId);
    if (existingPending) {
      return {
        request: existingPending,
        alreadyPending: true,
        message: `Consent request already pending patient approval in ${muhid}'s portal.`,
      };
    }

    const [doctor, hospital] = await Promise.all([
      this.tenantRepo.findDoctorById(doctorUser.doctorId),
      this.tenantRepo.findHospitalByTenantId(tenantId),
    ]);

    const windowLabel =
      typeof input.windowLabel === 'string' && input.windowLabel.trim()
        ? input.windowLabel.trim().slice(0, 40)
        : '24h window';
    const scopeLabel =
      typeof input.scopeLabel === 'string' && input.scopeLabel.trim()
        ? input.scopeLabel.trim().slice(0, 180)
        : 'Lab Reports, Consultations & Prescriptions';
    const allowedCategories = input.allowedCategories
      ? assertEnumArray(input.allowedCategories, RECORD_CATEGORIES, 'allowedCategories')
      : (['consultation', 'lab', 'prescription', 'discharge'] as RecordCategory[]);

    const req: ConsentRequest = {
      id: `CREQ-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      patientMuhid: patient.muhid,
      doctorId: doctor?.id ?? doctorUser.doctorId,
      doctorName: doctor?.name ?? doctorUser.name,
      specialty: doctor?.department ?? 'General Medicine',
      hospital: hospital?.name ?? 'Participating Hospital',
      tenantId,
      windowLabel,
      scopeLabel,
      allowedCategories,
      status: 'Pending',
    };

    return this.client.transaction(async () => {
      const created = await this.consentRepo.createRequest(req);
      await this.auditRepo.append({
        event: 'ConsentRequested',
        actorTenant: `${patient.muhid} ← ${tenantId}`,
        outcome: 'Logged',
        actorUserId: doctorUser.sub,
        tenantId,
        patientMuhid: patient.muhid,
      });
      await this.outboxRepo.enqueue('ConsentRequested', {
        requestId: created.id,
        patientMuhid: patient.muhid,
        tenantId,
      });
      return {
        request: created,
        alreadyPending: false,
        message: `Consent request sent to ${patient.muhid}. Patient must approve in Consent & Privacy before records unlock.`,
      };
    });
  }

  async approveRequest(patientMuhid: string, actorUserId: string, requestId: string) {
    const req = await this.consentRepo.findRequestById(requestId);
    if (!req) throw notFound('Consent request not found');
    if (req.patientMuhid.toUpperCase() !== patientMuhid.toUpperCase()) {
      throw forbidden('Cannot approve consent request for another patient');
    }
    if (req.status !== 'Pending') {
      return { request: req, grant: null };
    }

    const { expiryDisplay, expiresAtIso } = computeExpiryFromWindow(req.windowLabel);

    return this.client.transaction(async () => {
      const updatedReq = await this.consentRepo.updateRequestStatus(req.id, 'Approved');
      if (!updatedReq) throw notFound('Consent request not found');
      const grant = await this.consentRepo.createGrant({
        id: `GRANT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        patientMuhid: req.patientMuhid,
        recipientLabel: `${req.doctorName} · ${req.hospital}`,
        tenantId: req.tenantId,
        scopeLabel: req.scopeLabel,
        allowedCategories: req.allowedCategories,
        expiryDisplay,
        expiresAtIso,
        status: 'Active',
      });

      await this.auditRepo.append({
        event: 'ConsentGranted',
        actorTenant: `${req.patientMuhid} → ${req.tenantId}`,
        outcome: 'Allowed',
        actorUserId,
        tenantId: req.tenantId,
        patientMuhid: req.patientMuhid,
      });

      await this.outboxRepo.enqueue('ConsentGranted', {
        grantId: grant.id,
        patientMuhid: req.patientMuhid,
        tenantId: req.tenantId,
      });

      return { request: updatedReq, grant };
    });
  }

  async declineRequest(patientMuhid: string, actorUserId: string, requestId: string) {
    const req = await this.consentRepo.findRequestById(requestId);
    if (!req) throw notFound('Consent request not found');
    if (req.patientMuhid.toUpperCase() !== patientMuhid.toUpperCase()) {
      throw forbidden('Cannot decline consent request for another patient');
    }
    if (req.status !== 'Pending') {
      return req;
    }

    return this.client.transaction(async () => {
      const updated = await this.consentRepo.updateRequestStatus(req.id, 'Declined');
      if (!updated) throw notFound('Consent request not found');
      await this.auditRepo.append({
        event: 'ConsentDeclined',
        actorTenant: `${req.patientMuhid} → ${req.tenantId}`,
        outcome: 'Blocked',
        actorUserId,
        tenantId: req.tenantId,
        patientMuhid: req.patientMuhid,
      });
      return updated;
    });
  }

  async grantDirectAccess(
    patientMuhid: string,
    actorUserId: string,
    input: {
      recipientLabel: unknown;
      tenantId: unknown;
      scopeLabel: unknown;
      allowedCategories: unknown;
      expiryDisplay?: unknown;
      windowLabel?: unknown;
      recordId?: unknown;
    }
  ): Promise<ConsentGrant> {
    const recipientLabel = assertNonEmptyString(input.recipientLabel, 'recipientLabel', 2, 160);
    const tenantId = assertNonEmptyString(input.tenantId, 'tenantId', 3, 60);
    const scopeLabel = assertNonEmptyString(input.scopeLabel, 'scopeLabel', 2, 200);
    const allowedCategories = assertEnumArray(
      input.allowedCategories,
      RECORD_CATEGORIES,
      'allowedCategories'
    );

    const windowHint =
      typeof input.windowLabel === 'string'
        ? input.windowLabel
        : typeof input.expiryDisplay === 'string'
          ? input.expiryDisplay
          : '24h';
    const computed = computeExpiryFromWindow(windowHint);
    const expiryDisplay =
      typeof input.expiryDisplay === 'string' && input.expiryDisplay.trim()
        ? input.expiryDisplay.trim().slice(0, 40)
        : computed.expiryDisplay;

    const recordId =
      typeof input.recordId === 'string' && input.recordId.trim()
        ? input.recordId.trim()
        : undefined;

    return this.client.transaction(async () => {
      const grant = await this.consentRepo.createGrant({
        id: `GRANT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        patientMuhid,
        recipientLabel,
        tenantId,
        scopeLabel,
        allowedCategories,
        expiryDisplay,
        expiresAtIso: computed.expiresAtIso,
        status: 'Active',
        recordId,
      });

      await this.auditRepo.append({
        event: 'ConsentGranted',
        actorTenant: `${patientMuhid} → ${tenantId}`,
        outcome: 'Allowed',
        actorUserId,
        tenantId,
        patientMuhid,
      });

      await this.outboxRepo.enqueue('ConsentGranted', {
        grantId: grant.id,
        patientMuhid,
        tenantId,
      });

      return grant;
    });
  }

  async revokeGrant(patientMuhid: string, actorUserId: string, grantId: string): Promise<ConsentGrant> {
    const grant = await this.consentRepo.findGrantById(grantId);
    if (!grant) throw notFound('Consent grant not found');
    if (grant.patientMuhid.toUpperCase() !== patientMuhid.toUpperCase()) {
      throw forbidden('Cannot revoke another patient consent grant');
    }
    if (grant.status !== 'Active') return grant;

    return this.client.transaction(async () => {
      const revoked = await this.consentRepo.revokeGrant(grant.id);
      if (!revoked) throw notFound('Consent grant not found');
      await this.auditRepo.append({
        event: 'ConsentRevoked',
        actorTenant: `${grant.patientMuhid} → ${grant.tenantId}`,
        outcome: 'Logged',
        actorUserId,
        tenantId: grant.tenantId,
        patientMuhid: grant.patientMuhid,
      });
      await this.outboxRepo.enqueue('ConsentRevoked', {
        grantId: grant.id,
        patientMuhid: grant.patientMuhid,
        tenantId: grant.tenantId,
      });
      return revoked;
    });
  }

  async revokeAllGrants(patientMuhid: string, actorUserId: string): Promise<number> {
    return this.client.transaction(async () => {
      const count = await this.consentRepo.revokeAllActiveForPatient(patientMuhid);
      if (count > 0) {
        await this.auditRepo.append({
          event: 'ConsentRevokedAll',
          actorTenant: `${patientMuhid} → All Tenants (${count})`,
          outcome: 'Logged',
          actorUserId,
          patientMuhid,
        });
        await this.outboxRepo.enqueue('ConsentRevoked', {
          patientMuhid,
          revokedCount: count,
        });
      }
      return count;
    });
  }
}
