import { DatabaseClient } from '../config/database';
import { RecordCategory, VerificationStatus } from '../constants/domain';
import { MedicalRecord } from '../types';

interface RecordRow {
  id: string;
  patientMuhid: string;
  category: RecordCategory;
  icon: string;
  title: string;
  dateDisplay: string;
  isoDate: string;
  hospital: string;
  tenantId: string;
  doctor: string;
  doctorLine: string;
  verificationStatus: VerificationStatus;
  summary: string;
  fileName: string;
  scanStatus: string;
  prescriptionId: string | null;
  version: number;
}

function mapRecord(row: RecordRow): MedicalRecord {
  return {
    id: row.id,
    patientMuhid: row.patientMuhid,
    category: row.category,
    icon: row.icon,
    title: row.title,
    dateDisplay: row.dateDisplay,
    isoDate: row.isoDate,
    hospital: row.hospital,
    tenantId: row.tenantId,
    doctor: row.doctor,
    doctorLine: row.doctorLine,
    verificationStatus: row.verificationStatus,
    summary: row.summary,
    fileName: row.fileName,
    scanStatus: row.scanStatus,
    prescriptionId: row.prescriptionId ?? undefined,
    version: row.version,
  };
}

export class RecordRepository {
  constructor(private readonly client: DatabaseClient) {}

  listByPatient(
    patientMuhid: string,
    opts: {
      category?: RecordCategory | 'all';
      query?: string;
      sort?: 'newest' | 'oldest';
      hospital?: string;
      doctor?: string;
    } = {}
  ): MedicalRecord[] {
    const order = opts.sort === 'oldest' ? 'ASC' : 'DESC';
    const rows = this.client.db
      .prepare(
        `SELECT * FROM medical_records
         WHERE upper(patientMuhid) = upper(?) AND deletedAt IS NULL
         ORDER BY isoDate ${order}, createdAt ${order}`
      )
      .all(patientMuhid) as unknown as RecordRow[];

    const q = opts.query?.trim().toLowerCase() ?? '';
    const hosp = opts.hospital?.trim().toLowerCase() ?? '';
    const doc = opts.doctor?.trim().toLowerCase() ?? '';

    return rows.map(mapRecord).filter((rec) => {
      if (opts.category && opts.category !== 'all' && rec.category !== opts.category) {
        return false;
      }
      if (hosp && !rec.hospital.toLowerCase().includes(hosp)) return false;
      if (doc && !rec.doctor.toLowerCase().includes(doc)) return false;
      if (q) {
        const hay = `${rec.title} ${rec.hospital} ${rec.doctor} ${rec.summary} ${rec.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  findById(id: string): MedicalRecord | null {
    const row = this.client.db
      .prepare('SELECT * FROM medical_records WHERE id = ? AND deletedAt IS NULL')
      .get(id) as RecordRow | undefined;
    return row ? mapRecord(row) : null;
  }

  create(record: MedicalRecord): MedicalRecord {
    const now = new Date().toISOString();
    this.client.db
      .prepare(
        `INSERT INTO medical_records (id, patientMuhid, category, icon, title, dateDisplay, isoDate, hospital, tenantId, doctor, doctorLine, verificationStatus, summary, fileName, scanStatus, prescriptionId, version, deletedAt, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
      )
      .run(
        record.id,
        record.patientMuhid,
        record.category,
        record.icon,
        record.title,
        record.dateDisplay,
        record.isoDate,
        record.hospital,
        record.tenantId,
        record.doctor,
        record.doctorLine,
        record.verificationStatus,
        record.summary,
        record.fileName,
        record.scanStatus,
        record.prescriptionId ?? null,
        record.version ?? 1,
        now
      );
    return record;
  }

  updateScanAndVerificationStatus(
    id: string,
    verificationStatus: VerificationStatus,
    scanStatus: string
  ): void {
    this.client.db
      .prepare(
        `UPDATE medical_records SET verificationStatus = ?, scanStatus = ? WHERE id = ?`
      )
      .run(verificationStatus, scanStatus, id);
  }
}
