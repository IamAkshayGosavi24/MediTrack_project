import { DatabaseClient } from '../config/database';
import { ReportCategory, VerificationStatus } from '../constants/domain';
import { MedicalReportInternal } from '../types';

interface ReportRow {
  id: string;
  patientMuhid: string;
  fileName: string;
  mimeType: string;
  category: ReportCategory;
  facility: string;
  dateDisplay: string;
  verificationStatus: VerificationStatus;
  scanStatus: string;
  fileSize: string;
  summary: string;
  linkedRecordId: string;
  storageKey: string | null;
  encryptionIv: string | null;
  encryptionTag: string | null;
  sha256: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export class ReportRepository {
  constructor(private readonly client: DatabaseClient) {}

  listByPatient(patientMuhid: string): MedicalReportInternal[] {
    return this.client.db
      .prepare(
        `SELECT * FROM medical_reports
         WHERE upper(patientMuhid) = upper(?) AND deletedAt IS NULL
         ORDER BY createdAt DESC`
      )
      .all(patientMuhid) as unknown as MedicalReportInternal[];
  }

  findById(id: string): MedicalReportInternal | null {
    const row = this.client.db
      .prepare('SELECT * FROM medical_reports WHERE id = ? AND deletedAt IS NULL')
      .get(id) as ReportRow | undefined;
    return row ?? null;
  }

  findByIdOrLinkedRecordId(idOrRecordId: string): MedicalReportInternal | null {
    const row = this.client.db
      .prepare(
        'SELECT * FROM medical_reports WHERE (id = ? OR linkedRecordId = ?) AND deletedAt IS NULL LIMIT 1'
      )
      .get(idOrRecordId, idOrRecordId) as ReportRow | undefined;
    return row ?? null;
  }

  create(report: MedicalReportInternal): MedicalReportInternal {
    this.client.db
      .prepare(
        `INSERT INTO medical_reports (id, patientMuhid, fileName, mimeType, category, facility, dateDisplay, verificationStatus, scanStatus, fileSize, summary, linkedRecordId, storageKey, encryptionIv, encryptionTag, sha256, deletedAt, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
      )
      .run(
        report.id,
        report.patientMuhid,
        report.fileName,
        report.mimeType ?? 'application/pdf',
        report.category,
        report.facility,
        report.dateDisplay,
        report.verificationStatus,
        report.scanStatus,
        report.fileSize,
        report.summary,
        report.linkedRecordId,
        report.storageKey,
        report.encryptionIv,
        report.encryptionTag,
        report.sha256,
        report.createdAt
      );
    return report;
  }

  updateScanOutcome(
    id: string,
    verificationStatus: VerificationStatus,
    scanStatus: string
  ): void {
    this.client.db
      .prepare(
        `UPDATE medical_reports SET verificationStatus = ?, scanStatus = ? WHERE id = ?`
      )
      .run(verificationStatus, scanStatus, id);
  }
}
