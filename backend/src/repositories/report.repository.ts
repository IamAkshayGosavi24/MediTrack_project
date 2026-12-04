import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { VerificationStatus } from '../constants/domain';
import { MedicalReportInternal } from '../types';

interface ReportRow extends Document, MedicalReportInternal {}

export class ReportRepository {
  private readonly reports: Collection<ReportRow>;

  constructor(private readonly client: DatabaseClient) {
    this.reports = client.collection<ReportRow>('medical_reports');
  }

  async listByPatient(patientMuhid: string): Promise<MedicalReportInternal[]> {
    return this.reports
      .find(
        { patientMuhid: patientMuhid.trim().toUpperCase(), deletedAt: null },
        this.client.options()
      )
      .sort({ createdAt: -1 })
      .project<ReportRow>({ _id: 0 })
      .toArray();
  }

  async findById(id: string): Promise<MedicalReportInternal | null> {
    return this.reports.findOne(
      { id, deletedAt: null },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async findByIdOrLinkedRecordId(idOrRecordId: string): Promise<MedicalReportInternal | null> {
    return this.reports.findOne(
      {
        $or: [{ id: idOrRecordId }, { linkedRecordId: idOrRecordId }],
        deletedAt: null,
      },
      { ...this.client.options(), projection: { _id: 0 } }
    );
  }

  async create(report: MedicalReportInternal): Promise<MedicalReportInternal> {
    await this.reports.insertOne(
      { ...report, patientMuhid: report.patientMuhid.toUpperCase() },
      this.client.options()
    );
    return report;
  }

  async updateScanOutcome(
    id: string,
    verificationStatus: VerificationStatus,
    scanStatus: string
  ): Promise<void> {
    await this.reports.updateOne(
      { id },
      { $set: { verificationStatus, scanStatus } },
      this.client.options()
    );
  }
}
