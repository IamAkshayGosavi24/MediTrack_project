import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import {
  Prescription,
  PrescriptionMedicine,
  PrescriptionVersionEntry,
} from '../types';

interface PrescriptionRow {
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

export class PrescriptionRepository {
  constructor(private readonly client: DatabaseClient) {}

  private hydrate(row: PrescriptionRow): Prescription {
    const versions = this.client.db
      .prepare(
        `SELECT version, updatedAt, updatedBy, note
         FROM prescription_versions WHERE prescriptionId = ? ORDER BY version ASC`
      )
      .all(row.id) as unknown as PrescriptionVersionEntry[];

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
      versionHistory: versions,
    };
  }

  listByPatient(patientMuhid: string): Prescription[] {
    const rows = this.client.db
      .prepare(
        `SELECT * FROM prescriptions WHERE upper(patientMuhid) = upper(?) ORDER BY createdAt DESC`
      )
      .all(patientMuhid) as unknown as PrescriptionRow[];
    return rows.map((r) => this.hydrate(r));
  }

  findById(id: string): Prescription | null {
    const row = this.client.db
      .prepare('SELECT * FROM prescriptions WHERE id = ?')
      .get(id) as PrescriptionRow | undefined;
    return row ? this.hydrate(row) : null;
  }

  findByIdempotencyKey(key: string): Prescription | null {
    const row = this.client.db
      .prepare('SELECT * FROM prescriptions WHERE idempotencyKey = ?')
      .get(key) as PrescriptionRow | undefined;
    return row ? this.hydrate(row) : null;
  }

  createWithVersion(
    rx: Omit<Prescription, 'versionHistory'>,
    initialVersion: PrescriptionVersionEntry,
    idempotencyKey?: string
  ): Prescription {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO prescriptions (id, patientMuhid, title, status, version, doctorId, doctorName, doctorSpecialty, hospital, tenantId, issuedDate, followUpDate, diagnosis, clinicalNotes, medicinesJson, idempotencyKey, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        rx.id,
        rx.patientMuhid,
        rx.title,
        rx.status,
        rx.version,
        rx.doctorId ?? '',
        rx.doctorName,
        rx.doctorSpecialty,
        rx.hospital,
        rx.tenantId,
        rx.issuedDate,
        rx.followUpDate,
        rx.diagnosis,
        rx.clinicalNotes,
        JSON.stringify(rx.medicines),
        idempotencyKey ?? null,
        now,
        now
      );

    this.client.db
      .prepare(
        `INSERT INTO prescription_versions (id, prescriptionId, version, updatedAt, updatedBy, note, snapshotJson)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `RXV-${crypto.randomUUID().slice(0, 8)}`,
        rx.id,
        initialVersion.version,
        initialVersion.updatedAt,
        initialVersion.updatedBy,
        initialVersion.note,
        JSON.stringify({
          diagnosis: rx.diagnosis,
          followUpDate: rx.followUpDate,
          clinicalNotes: rx.clinicalNotes,
          medicines: rx.medicines,
        })
      );

    return this.findById(rx.id)!;
  }

  appendCorrectionVersion(
    prescriptionId: string,
    updates: {
      diagnosis: string;
      followUpDate: string;
      clinicalNotes: string;
      medicines: PrescriptionMedicine[];
      nextVersion: number;
      versionEntry: PrescriptionVersionEntry;
    }
  ): Prescription {
    this.client.db
      .prepare(
        `UPDATE prescriptions
         SET diagnosis = ?, followUpDate = ?, clinicalNotes = ?, medicinesJson = ?, version = ?, updatedAt = ?
         WHERE id = ?`
      )
      .run(
        updates.diagnosis,
        updates.followUpDate,
        updates.clinicalNotes,
        JSON.stringify(updates.medicines),
        updates.nextVersion,
        new Date().toISOString(),
        prescriptionId
      );

    this.client.db
      .prepare(
        `INSERT INTO prescription_versions (id, prescriptionId, version, updatedAt, updatedBy, note, snapshotJson)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `RXV-${crypto.randomUUID().slice(0, 8)}`,
        prescriptionId,
        updates.versionEntry.version,
        updates.versionEntry.updatedAt,
        updates.versionEntry.updatedBy,
        updates.versionEntry.note,
        JSON.stringify({
          diagnosis: updates.diagnosis,
          followUpDate: updates.followUpDate,
          clinicalNotes: updates.clinicalNotes,
          medicines: updates.medicines,
        })
      );

    return this.findById(prescriptionId)!;
  }
}
