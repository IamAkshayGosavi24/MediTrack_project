import { DatabaseClient } from '../config/database';
import {
  AUDIT_OUTCOMES,
  AuditOutcome,
  DOCTOR_STATUSES,
  HOSPITAL_STATUSES,
} from '../constants/domain';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { notFound } from '../utils/errors';
import { assertEnum } from '../utils/validation';

export class AdminService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly tenantRepo: TenantRepository,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  getOverview(outcomeFilter?: string) {
    const filter =
      outcomeFilter && outcomeFilter !== 'ALL'
        ? assertEnum(outcomeFilter, AUDIT_OUTCOMES, 'outcome')
        : 'ALL';

    const hospitals = this.tenantRepo.listHospitals();
    const doctors = this.tenantRepo.listAllDoctors();
    const auditEvents = this.auditRepo.list(filter as AuditOutcome | 'ALL', 200);
    const integrity = this.auditRepo.verifyChain();

    return {
      hospitals,
      doctors,
      auditEvents,
      integrity,
    };
  }

  setHospitalStatus(hospitalId: string, actorUserId: string, rawStatus: unknown) {
    const status = assertEnum(rawStatus, HOSPITAL_STATUSES, 'status');
    const existing = this.tenantRepo.findHospitalById(hospitalId);
    if (!existing) throw notFound('Hospital tenant not found');

    return this.client.transaction(() => {
      const updated = this.tenantRepo.updateHospitalStatus(hospitalId, status)!;
      this.auditRepo.append({
        event: status === 'Active' ? 'TenantActivated' : 'TenantSuspended',
        actorTenant: `Platform SecOps → ${updated.tenantId}`,
        outcome: status === 'Active' ? 'Allowed' : 'Blocked',
        actorUserId,
        tenantId: updated.tenantId,
      });
      this.outboxRepo.enqueue('TenantStatusChanged', {
        hospitalId: updated.id,
        tenantId: updated.tenantId,
        status,
      });
      return updated;
    });
  }

  setDoctorStatus(doctorId: string, actorUserId: string, rawStatus: unknown) {
    const status = assertEnum(rawStatus, DOCTOR_STATUSES, 'status');
    const existing = this.tenantRepo.findDoctorById(doctorId);
    if (!existing) throw notFound('Doctor not found');

    return this.client.transaction(() => {
      const updated = this.tenantRepo.updateDoctorStatus(doctorId, status)!;
      this.auditRepo.append({
        event: status === 'Active' ? 'DoctorVerified' : 'DoctorRejected',
        actorTenant: `Platform SecOps → ${updated.registrationNumber}`,
        outcome: status === 'Active' ? 'Allowed' : 'Blocked',
        actorUserId,
        tenantId: updated.tenantId,
      });
      return updated;
    });
  }

  getAuditLogs(outcomeFilter?: string, limit = 100) {
    const filter =
      outcomeFilter && outcomeFilter !== 'ALL'
        ? assertEnum(outcomeFilter, AUDIT_OUTCOMES, 'outcome')
        : 'ALL';
    return {
      auditEvents: this.auditRepo.list(filter as AuditOutcome | 'ALL', Math.min(500, Math.max(1, limit))),
      chainValid: this.auditRepo.verifyChain().valid,
    };
  }
}
