import { DatabaseClient } from '../config/database';
import { AppointmentStatus } from '../constants/domain';
import { Appointment } from '../types';

export class AppointmentRepository {
  constructor(private readonly client: DatabaseClient) {}

  listByPatient(patientMuhid: string): Appointment[] {
    return this.client.db
      .prepare(
        `SELECT id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, dateDisplay, isoDate, slot, status, prescriptionId
         FROM appointments WHERE upper(patientMuhid) = upper(?) ORDER BY createdAt DESC`
      )
      .all(patientMuhid) as unknown as Appointment[];
  }

  listByTenant(tenantId: string): Appointment[] {
    return this.client.db
      .prepare(
        `SELECT id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, dateDisplay, isoDate, slot, status, prescriptionId
         FROM appointments WHERE tenantId = ? ORDER BY isoDate DESC`
      )
      .all(tenantId) as unknown as Appointment[];
  }

  findById(id: string): Appointment | null {
    const row = this.client.db
      .prepare(
        `SELECT id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, dateDisplay, isoDate, slot, status, prescriptionId
         FROM appointments WHERE id = ?`
      )
      .get(id) as Appointment | undefined;
    return row ?? null;
  }

  create(appt: Appointment): Appointment {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO appointments (id, patientMuhid, doctorId, doctorName, specialty, hospital, tenantId, dateDisplay, isoDate, slot, status, prescriptionId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        appt.id,
        appt.patientMuhid,
        appt.doctorId ?? null,
        appt.doctorName,
        appt.specialty,
        appt.hospital,
        appt.tenantId,
        appt.dateDisplay,
        appt.isoDate ?? '',
        appt.slot ?? '',
        appt.status,
        appt.prescriptionId ?? null,
        now,
        now
      );
    return appt;
  }

  updateStatus(id: string, status: AppointmentStatus): Appointment | null {
    this.client.db
      .prepare('UPDATE appointments SET status = ?, updatedAt = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
    return this.findById(id);
  }
}
