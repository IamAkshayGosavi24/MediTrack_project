import crypto from 'node:crypto';
import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import {
  Prescription,
  PrescriptionMedicine,
  PrescriptionVersionEntry,
} from '../types';

interface PrescriptionRow extends Document {
  id: string;
  patientMuhid: string;
  title: string;
  status: 'Active' | 'Completed';
  version: number;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  hospital: string;
  tenantId: string;
  issuedDate: string;
  followUpDate: string;
  diagnosis: string;
  clinicalNotes: string;
  medicinesJson: string;
  idempotencyKey: string | null;
  createdAt: string;
  updatedAt: string;
}

interface VersionRow extends Document, PrescriptionVersionEntry {
  id: string;
  prescriptionId: string;
  snapshotJson: string;
}

export class PrescriptionRepository {
  private readonly prescriptions: Collection<PrescriptionRow>;
  private readonly versions: Collection<VersionRow>;

  constructor(private readonly client: DatabaseClient) {
    this.prescriptions = client.collection<PrescriptionRow>('prescriptions');
    this.versions = client.collection<VersionRow>('prescription_versions');
  }

  private async hydrate(row: PrescriptionRow): Promise<Prescription> {
    const versions = await this.versions
      .find(
        { prescriptionId: row.id },
        { ...this.client.options(), projection: { _id: 0, version: 1, updatedAt: 1, updatedBy: 1, note: 1 } }
      )
      .sort({ version: 1 })
      .toArray();

    return {
      id: row.id,
      patientMuhid: row.patientMuhid,
      title: row.title,
      status: row.status,
      version: row.version,
      doctorId: row.doctorId,
      doctorName: row.doctorName,
      doctorSpecialty: row.doctorSpecialty,
      hospital: row.hospital,
      tenantId: row.tenantId,
      issuedDate: row.issuedDate,
      followUpDate: row.followUpDate,
      diagnosis: row.diagnosis,
      clinicalNotes: row.clinicalNotes,
      medicines: JSON.parse(row.medicinesJson) as PrescriptionMedicine[],
      versionHistory: versions.map(({ version, updatedAt, updatedBy, note }) => ({
        version,
        updatedAt,
        updatedBy,
        note,
      })),
    };
  }

  async listByPatient(patientMuhid: string): Promise<Prescription[]> {
    const rows = await this.prescriptions
      .find(
        { patientMuhid: patientMuhid.trim().toUpperCase() },
        this.client.options()
      )
      .sort({ createdAt: -1 })
      .toArray();
    return Promise.all(rows.map((row) => this.hydrate(row)));
  }

  async findById(id: string): Promise<Prescription | null> {
    const row = await this.prescriptions.findOne({ id }, this.client.options());
    return row ? this.hydrate(row) : null;
  }

  async findByIdempotencyKey(key: string): Promise<Prescription | null> {
    const row = await this.prescriptions.findOne(
      { idempotencyKey: key },
      this.client.options()
    );
    return row ? this.hydrate(row) : null;
  }

  async createWithVersion(
    rx: Omit<Prescription, 'versionHistory'>,
    initialVersion: PrescriptionVersionEntry,
    idempotencyKey?: string
  ): Promise<Prescription> {
    return this.client.transaction(async () => {
      const now = new Date().toISOString();
      await this.prescriptions.insertOne(
        {
          ...rx,
          patientMuhid: rx.patientMuhid.toUpperCase(),
          doctorId: rx.doctorId ?? '',
          medicinesJson: JSON.stringify(rx.medicines),
          idempotencyKey: idempotencyKey ?? null,
          createdAt: now,
          updatedAt: now,
        },
        this.client.options()
      );

      await this.versions.insertOne(
        {
          id: `RXV-${crypto.randomUUID().slice(0, 8)}`,
          prescriptionId: rx.id,
          version: initialVersion.version,
          updatedAt: initialVersion.updatedAt,
          updatedBy: initialVersion.updatedBy,
          note: initialVersion.note,
          snapshotJson: JSON.stringify({
            diagnosis: rx.diagnosis,
            followUpDate: rx.followUpDate,
            clinicalNotes: rx.clinicalNotes,
            medicines: rx.medicines,
          }),
        },
        this.client.options()
      );

      const created = await this.findById(rx.id);
      if (!created) throw new Error('Failed to read created prescription.');
      return created;
    });
  }

  async appendCorrectionVersion(
    prescriptionId: string,
    updates: {
      diagnosis: string;
      followUpDate: string;
      clinicalNotes: string;
      medicines: PrescriptionMedicine[];
      nextVersion: number;
      versionEntry: PrescriptionVersionEntry;
    }
  ): Promise<Prescription> {
    return this.client.transaction(async () => {
      await this.prescriptions.updateOne(
        { id: prescriptionId },
        {
          $set: {
            diagnosis: updates.diagnosis,
            followUpDate: updates.followUpDate,
            clinicalNotes: updates.clinicalNotes,
            medicinesJson: JSON.stringify(updates.medicines),
            version: updates.nextVersion,
            updatedAt: new Date().toISOString(),
          },
        },
        this.client.options()
      );

      await this.versions.insertOne(
        {
          id: `RXV-${crypto.randomUUID().slice(0, 8)}`,
          prescriptionId,
          version: updates.versionEntry.version,
          updatedAt: updates.versionEntry.updatedAt,
          updatedBy: updates.versionEntry.updatedBy,
          note: updates.versionEntry.note,
          snapshotJson: JSON.stringify({
            diagnosis: updates.diagnosis,
            followUpDate: updates.followUpDate,
            clinicalNotes: updates.clinicalNotes,
            medicines: updates.medicines,
          }),
        },
        this.client.options()
      );

      const updated = await this.findById(prescriptionId);
      if (!updated) throw new Error('Prescription not found after correction.');
      return updated;
    });
  }
}
