import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { AppointmentStatus } from '../constants/domain';
import { Appointment } from '../types';

interface AppointmentRow extends Document, Appointment {
  createdAt: string;
  updatedAt: string;
}

export class AppointmentRepository {
  private readonly appointments: Collection<AppointmentRow>;

  constructor(private readonly client: DatabaseClient) {
    this.appointments = client.collection<AppointmentRow>('appointments');
  }

  async listByPatient(patientMuhid: string): Promise<Appointment[]> {
    return this.appointments
      .find(
        { patientMuhid: patientMuhid.trim().toUpperCase() },
        this.client.options()
      )
      .sort({ createdAt: -1 })
      .project<Appointment>({ _id: 0 })
      .toArray();
  }

  async listByTenant(tenantId: string): Promise<Appointment[]> {
    return this.appointments
      .find({ tenantId }, this.client.options())
      .sort({ isoDate: -1 })
      .project<Appointment>({ _id: 0 })
      .toArray();
  }

  async findById(id: string): Promise<Appointment | null> {
    return this.appointments.findOne(
      { id },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async create(appt: Appointment): Promise<Appointment> {
    const now = new Date().toISOString();
    await this.appointments.insertOne(
      {
        ...appt,
        patientMuhid: appt.patientMuhid.toUpperCase(),
        doctorId: appt.doctorId,
        isoDate: appt.isoDate ?? '',
        slot: appt.slot ?? '',
        prescriptionId: appt.prescriptionId,
        createdAt: now,
        updatedAt: now,
      },
      this.client.options()
    );
    return appt;
  }

  async updateStatus(id: string, status: AppointmentStatus): Promise<Appointment | null> {
    await this.appointments.updateOne(
      { id },
      { $set: { status, updatedAt: new Date().toISOString() } },
      this.client.options()
    );
    return this.findById(id);
  }
}
