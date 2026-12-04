import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { SosRepository } from '../repositories/sos.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { conflict, notFound } from '../utils/errors';
import { assertNonEmptyString } from '../utils/validation';

export class TenantService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly tenantRepo: TenantRepository,
    private readonly sosRepo: SosRepository,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  async getHospitalOverview(tenantId: string) {
    const hospital = await this.tenantRepo.findHospitalByTenantId(tenantId);
    if (!hospital) throw notFound('Hospital tenant not found');
    const [doctors, sosEvents] = await Promise.all([
      this.tenantRepo.listDoctorsByTenant(tenantId),
      this.sosRepo.listByTenant(tenantId),
    ]);
    const activeSosCount = sosEvents.filter((s) => s.status === 'Active').length;
    return {
      hospital,
      doctors,
      sosEvents,
      metrics: {
        registeredDoctors: doctors.length,
        verifiedRecordsCount: hospital.verifiedRecordsCount,
        activeSosCount,
      },
    };
  }

  async inviteDoctor(
    tenantId: string,
    actorUserId: string,
    input: {
      name: unknown;
      registrationNumber: unknown;
      department: unknown;
    }
  ) {
    const hospital = await this.tenantRepo.findHospitalByTenantId(tenantId);
    if (!hospital) throw notFound('Hospital tenant not found');

    const name = assertNonEmptyString(input.name, 'name', 2, 120);
    const registrationNumber = assertNonEmptyString(
      input.registrationNumber,
      'registrationNumber',
      4,
      40
    ).toUpperCase();
    const department = assertNonEmptyString(input.department, 'department', 2, 80);

    const existing = await this.tenantRepo.findDoctorByRegistration(registrationNumber);
    if (existing) {
      throw conflict(
        `Clinician with registration ${registrationNumber} already exists`,
        'DUPLICATE_REGISTRATION'
      );
    }

    const invitationExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const id = `DOC-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;

    return this.client.transaction(async () => {
      const doctor = await this.tenantRepo.createInvitedDoctor({
        id,
        name,
        registrationNumber,
        department,
        hospitalName: hospital.name,
        tenantId,
        invitationExpiresAt,
      });

      await this.auditRepo.append({
        event: 'DoctorInvited',
        actorTenant: `${tenantId} · ${registrationNumber}`,
        outcome: 'Logged',
        actorUserId,
        tenantId,
      });

      await this.outboxRepo.enqueue('DoctorInvited', {
        doctorId: doctor.id,
        tenantId,
        registrationNumber,
        invitationExpiresAt,
      });

      return { doctor, invitationExpiresAt };
    });
  }
}
