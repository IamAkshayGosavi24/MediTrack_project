import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { PatientRepository } from '../repositories/patient.repository';
import { SosRepository } from '../repositories/sos.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { EmergencySOS } from '../types';
import { AccessTokenPayload } from '../utils/crypto';
import { formatTimestampNow } from '../utils/dates';
import { forbidden, notFound } from '../utils/errors';
import { assertNonEmptyString } from '../utils/validation';

export class SosService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly sosRepo: SosRepository,
    private readonly patientRepo: PatientRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  async dispatch(
    patientMuhid: string,
    actorUserId: string,
    input: { receivingHospital: unknown; tenantId?: unknown }
  ): Promise<EmergencySOS> {
    const receivingHospital = assertNonEmptyString(
      input.receivingHospital,
      'receivingHospital',
      3,
      160
    );
    const patient = await this.patientRepo.findByMuhid(patientMuhid);
    if (!patient) throw notFound('Patient profile not found');

    const matchedHospital =
      typeof input.tenantId === 'string' && input.tenantId.trim()
        ? await this.tenantRepo.findHospitalByTenantId(input.tenantId.trim())
        : await this.tenantRepo.findActiveHospitalByNameOrTenant(receivingHospital);

    const tenantId =
      matchedHospital?.tenantId ??
      (receivingHospital.includes("St. John")
        ? 'TENANT-BLR-014'
        : receivingHospital.includes('Manipal')
          ? 'TENANT-BLR-003'
          : 'TENANT-BLR-021');

    const sos: EmergencySOS = {
      id: `SOS-${new Date().getUTCFullYear()}-${crypto.randomInt(100, 9999)}`,
      patientMuhid: patient.muhid,
      patientName: patient.name,
      bloodGroup: patient.bloodGroup.replace(' Positive', '+').replace(' Negative', '-'),
      allergies: patient.allergies,
      activeConditions: patient.chronicConditions,
      emergencyContact: patient.emergencyContact,
      receivingHospital,
      tenantId,
      dispatchedAt: formatTimestampNow(),
      status: 'Active',
    };

    return this.client.transaction(async () => {
      const created = await this.sosRepo.create(sos);
      await this.auditRepo.append({
        event: 'EmergencyRequested',
        actorTenant: `${patient.muhid} → ${tenantId} (${created.id})`,
        outcome: 'Logged',
        actorUserId,
        tenantId,
        patientMuhid: patient.muhid,
      });
      await this.outboxRepo.enqueue('EmergencyRequested', {
        sosId: created.id,
        patientMuhid: patient.muhid,
        tenantId,
      });
      return created;
    });
  }

  async listForActor(actor: AccessTokenPayload): Promise<EmergencySOS[]> {
    if (actor.role === 'patient' && actor.muhid) {
      return this.sosRepo.listByPatient(actor.muhid);
    }
    if (actor.role === 'hospital' && actor.tenantId) {
      return this.sosRepo.listByTenant(actor.tenantId);
    }
    throw forbidden('Role cannot list SOS events');
  }

  async acknowledge(hospitalUser: AccessTokenPayload, sosId: string): Promise<EmergencySOS> {
    if (!hospitalUser.tenantId) {
      throw forbidden('Tenant context required');
    }
    const sos = await this.sosRepo.findById(sosId);
    if (!sos) throw notFound('Emergency SOS not found');
    if (sos.tenantId !== hospitalUser.tenantId) {
      await this.auditRepo.append({
        event: 'CrossTenantSosAccessBlocked',
        actorTenant: `${hospitalUser.tenantId} → ${sos.tenantId} (${sos.id})`,
        outcome: 'Blocked',
        actorUserId: hospitalUser.sub,
        tenantId: hospitalUser.tenantId,
      });
      throw forbidden('Cannot acknowledge an Emergency SOS assigned to another hospital tenant');
    }
    if (sos.status === 'Acknowledged') return sos;

    return this.client.transaction(async () => {
      const updated = await this.sosRepo.acknowledge(sos.id, hospitalUser.name);
      if (!updated) throw notFound('Emergency SOS not found');
      await this.auditRepo.append({
        event: 'EmergencyAcknowledged',
        actorTenant: `${sos.tenantId} · ${sos.id}`,
        outcome: 'Logged',
        actorUserId: hospitalUser.sub,
        tenantId: sos.tenantId,
        patientMuhid: sos.patientMuhid,
      });
      return updated;
    });
  }
}
