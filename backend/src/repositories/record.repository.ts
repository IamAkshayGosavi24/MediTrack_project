import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { RecordCategory, VerificationStatus } from '../constants/domain';
import { MedicalRecord } from '../types';

interface RecordRow extends Document, MedicalRecord {
  deletedAt: string | null;
  createdAt: string;
}

function mapRecord(row: RecordRow): MedicalRecord {
  const { _id: _ignored, deletedAt: _deletedAt, createdAt: _createdAt, ...record } = row;
  return record;
}

export class RecordRepository {
  private readonly records: Collection<RecordRow>;

  constructor(private readonly client: DatabaseClient) {
    this.records = client.collection<RecordRow>('medical_records');
  }

  async listByPatient(
    patientMuhid: string,
    opts: {
      category?: RecordCategory | 'all';
      query?: string;
      sort?: 'newest' | 'oldest';
      hospital?: string;
      doctor?: string;
    } = {}
  ): Promise<MedicalRecord[]> {
    const direction = opts.sort === 'oldest' ? 1 : -1;
    const rows = await this.records
      .find(
        { patientMuhid: patientMuhid.trim().toUpperCase(), deletedAt: null },
        this.client.options()
      )
      .sort({ isoDate: direction, createdAt: direction })
      .project<RecordRow>({ _id: 0 })
      .toArray();

    const q = opts.query?.trim().toLowerCase() ?? '';
    const hosp = opts.hospital?.trim().toLowerCase() ?? '';
    const doc = opts.doctor?.trim().toLowerCase() ?? '';

    return rows.map(mapRecord).filter((record) => {
      if (opts.category && opts.category !== 'all' && record.category !== opts.category) {
        return false;
      }
      if (hosp && !record.hospital.toLowerCase().includes(hosp)) return false;
      if (doc && !record.doctor.toLowerCase().includes(doc)) return false;
      if (q) {
        const hay = `${record.title} ${record.hospital} ${record.doctor} ${record.summary} ${record.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  async findById(id: string): Promise<MedicalRecord | null> {
    const row = await this.records.findOne(
      { id, deletedAt: null },
      this.client.options()
    );
    return row ? mapRecord(row) : null;
  }

  async create(record: MedicalRecord): Promise<MedicalRecord> {
    const now = new Date().toISOString();
    await this.records.insertOne(
      {
        ...record,
        patientMuhid: record.patientMuhid.toUpperCase(),
        prescriptionId: record.prescriptionId,
        version: record.version ?? 1,
        deletedAt: null,
        createdAt: now,
      },
      this.client.options()
    );
    return record;
  }

  async updateScanAndVerificationStatus(
    id: string,
    verificationStatus: VerificationStatus,
    scanStatus: string
  ): Promise<void> {
    await this.records.updateOne(
      { id },
      { $set: { verificationStatus, scanStatus } },
      this.client.options()
    );
  }
}
