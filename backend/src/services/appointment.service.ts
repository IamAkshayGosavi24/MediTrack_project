import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { AppointmentRepository } from '../repositories/appointment.repository';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { Appointment } from '../types';
import { AccessTokenPayload } from '../utils/crypto';
import { formatDisplayDate } from '../utils/dates';
import { forbidden, notFound } from '../utils/errors';
import { assertIsoDate, assertNonEmptyString } from '../utils/validation';

export class AppointmentService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly apptRepo: AppointmentRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  async listDoctors(specialty?: string, query?: string) {
    return this.tenantRepo.listActiveDoctorsForDirectory(specialty, query);
  }

  async listForActor(actor: AccessTokenPayload): Promise<Appointment[]> {
    if (actor.role === 'patient' && actor.muhid) {
      return this.apptRepo.listByPatient(actor.muhid);
    }
    if ((actor.role === 'doctor' || actor.role === 'hospital') && actor.tenantId) {
      return this.apptRepo.listByTenant(actor.tenantId);
    }
    throw forbidden('Role is not permitted to list appointments');
  }

  async book(
    patientMuhid: string,
    actorUserId: string,
    input: {
      specialty: unknown;
      doctorOption: unknown;
      doctorId?: unknown;
      date: unknown;
      slot: unknown;
    }
  ): Promise<Appointment> {
    const specialty = assertNonEmptyString(input.specialty, 'specialty', 2, 100);
    const doctorOption = assertNonEmptyString(input.doctorOption, 'doctorOption', 2, 160);
    const isoDate = assertIsoDate(input.date, 'date', true);
    const slot = assertNonEmptyString(input.slot, 'slot', 4, 20);

    const [doctorNamePart, hospitalPart] = doctorOption.split('·').map((s) => s.trim());
    const matchedDoc = typeof input.doctorId === 'string' && input.doctorId.trim()
      ? await this.tenantRepo.findDoctorById(input.doctorId.trim())
      : null;

    const resolvedHospital = matchedDoc
      ? await this.tenantRepo.findHospitalByTenantId(matchedDoc.tenantId)
      : hospitalPart
        ? await this.tenantRepo.findActiveHospitalByNameOrTenant(hospitalPart)
        : null;

    const tenantId =
      matchedDoc?.tenantId ??
      resolvedHospital?.tenantId ??
      (hospitalPart?.includes("St. John")
        ? 'TENANT-BLR-014'
        : hospitalPart?.includes('Manipal')
          ? 'TENANT-BLR-003'
          : 'TENANT-BLR-021');

    const appt: Appointment = {
      id: `APT-${new Date().getUTCFullYear()}-${crypto.randomInt(500, 9999)}`,
      patientMuhid,
      doctorId: matchedDoc?.id,
      doctorName: matchedDoc?.name ?? (doctorNamePart || doctorOption),
      specialty: matchedDoc?.department ?? specialty,
      hospital: resolvedHospital?.name ?? (hospitalPart || 'Fortis Memorial Hospital'),
      tenantId,
      dateDisplay: `${formatDisplayDate(isoDate)}, ${slot}`,
      isoDate,
      slot,
      status: 'Confirmed',
    };

    return this.client.transaction(async () => {
      const created = await this.apptRepo.create(appt);
      await this.auditRepo.append({
        event: 'AppointmentConfirmed',
        actorTenant: `${patientMuhid} → ${tenantId}`,
        outcome: 'Allowed',
        actorUserId,
        tenantId,
        patientMuhid,
      });
      await this.outboxRepo.enqueue('AppointmentConfirmed', {
        appointmentId: created.id,
        patientMuhid,
        tenantId,
      });
      return created;
    });
  }

  async cancel(patientMuhid: string, actorUserId: string, appointmentId: string): Promise<Appointment> {
    const appt = await this.apptRepo.findById(appointmentId);
    if (!appt) throw notFound('Appointment not found');
    if (appt.patientMuhid.toUpperCase() !== patientMuhid.toUpperCase()) {
      throw forbidden('Cannot cancel another patient appointment');
    }

    return this.client.transaction(async () => {
      const updated = await this.apptRepo.updateStatus(appt.id, 'Cancelled');
      if (!updated) throw notFound('Appointment not found');
      await this.auditRepo.append({
        event: 'AppointmentCancelled',
        actorTenant: `${patientMuhid} → ${appt.tenantId}`,
        outcome: 'Logged',
        actorUserId,
        tenantId: appt.tenantId,
        patientMuhid,
      });
      return updated;
    });
  }
}
