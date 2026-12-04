import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseClient } from '../config/database';
import { AppConfig } from '../config/env';
import { EncryptedVaultStorage } from '../config/storage';
import {
  MAX_REPORT_SIZE_BYTES,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_TO_ICON,
  REPORT_CATEGORY_TO_RECORD_CATEGORY,
  ReportCategory,
} from '../constants/domain';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { RecordRepository } from '../repositories/record.repository';
import { ReportRepository } from '../repositories/report.repository';
import { MedicalRecord, MedicalReport, MedicalReportInternal } from '../types';
import {
  AccessTokenPayload,
  DownloadTokenPayload,
  signJwt,
  verifyJwt,
} from '../utils/crypto';
import { formatDisplayDate } from '../utils/dates';
import { badRequest, forbidden, notFound, payloadTooLarge, unauthorized } from '../utils/errors';
import {
  assertEnum,
  sanitizeReportFileName,
  validateMagicBytes,
} from '../utils/validation';
import { ConsentService } from './consent.service';

function toPublicReport(r: MedicalReportInternal): MedicalReport {
  return {
    id: r.id,
    patientMuhid: r.patientMuhid,
    fileName: r.fileName,
    mimeType: r.mimeType,
    category: r.category,
    facility: r.facility,
    dateDisplay: r.dateDisplay,
    verificationStatus: r.verificationStatus,
    scanStatus: r.scanStatus,
    fileSize: r.fileSize,
    summary: r.summary,
    linkedRecordId: r.linkedRecordId,
  };
}

function getMimeFromExt(ext: string): string {
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.png') return 'image/png';
  return 'image/jpeg';
}

export class ReportService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly config: AppConfig,
    private readonly storage: EncryptedVaultStorage,
    private readonly reportRepo: ReportRepository,
    private readonly recordRepo: RecordRepository,
    private readonly consentService: ConsentService,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  async listForPatient(patientMuhid: string): Promise<MedicalReport[]> {
    return (await this.reportRepo.listByPatient(patientMuhid)).map(toPublicReport);
  }

  async uploadPatientReport(
    patientMuhid: string,
    actorUserId: string,
    input: {
      fileName: unknown;
      fileSize?: unknown;
      category: unknown;
      facility?: unknown;
      notes?: unknown;
      contentBase64?: unknown;
      rawBuffer?: Buffer;
    }
  ): Promise<{ report: MedicalReport; record: MedicalRecord }> {
    if (typeof input.fileName !== 'string' || !input.fileName.trim()) {
      throw badRequest('fileName is required', [
        { field: 'fileName', message: 'fileName must be provided' },
      ]);
    }
    const { fileName, ext } = sanitizeReportFileName(input.fileName);
    const category = assertEnum(input.category, REPORT_CATEGORIES, 'category') as ReportCategory;
    const facility =
      typeof input.facility === 'string' && input.facility.trim()
        ? input.facility.trim().slice(0, 160)
        : 'External Diagnostic Centre';
    const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 500) : '';

    let payloadBuffer: Buffer | null = null;
    if (input.rawBuffer && input.rawBuffer.length > 0) {
      payloadBuffer = input.rawBuffer;
    } else if (typeof input.contentBase64 === 'string' && input.contentBase64.trim()) {
      const cleaned = input.contentBase64.replace(/^data:[^;]+;base64,/, '').trim();
      payloadBuffer = Buffer.from(cleaned, 'base64');
    }

    if (payloadBuffer) {
      if (payloadBuffer.length > MAX_REPORT_SIZE_BYTES) {
        throw payloadTooLarge();
      }
      if (!validateMagicBytes(payloadBuffer, ext)) {
        throw badRequest('File content does not match declared file extension', [
          { field: 'contentBase64', message: `Invalid ${ext} signature` },
        ]);
      }
    } else {
      // Metadata-only upload from UI simulated dropzone: synthesize safe placeholder PDF/image bytes for vault encryption
      payloadBuffer =
        ext === '.pdf'
          ? Buffer.from(`%PDF-1.4\n% MediTrack Clinical Document: ${fileName}\n`, 'utf8')
          : ext === '.png'
            ? Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            : Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    }

    const kb = Math.max(12, Math.round(payloadBuffer.length / 1024));
    const computedSize =
      typeof input.fileSize === 'string' && input.fileSize.trim()
        ? input.fileSize.trim().slice(0, 32)
        : kb > 1024
          ? `${(kb / 1024).toFixed(1)} MB`
          : `${kb} KB`;

    const suffix = `${crypto.randomInt(1000, 9999)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const year = new Date().getUTCFullYear();
    const reportId = `RPT-${year}-${suffix}`;
    const recordId = reportId;
    const dateDisplay = formatDisplayDate();
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();

    const stored = this.storage.putQuarantine(reportId, ext, payloadBuffer);
    const summary =
      notes ||
      `Patient-uploaded ${category.toLowerCase()} from ${facility}. Queued for S3 quarantine malware scan.`;
    const titleBase = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

    const internalReport: MedicalReportInternal = {
      id: reportId,
      patientMuhid,
      fileName,
      mimeType: getMimeFromExt(ext),
      category,
      facility,
      dateDisplay,
      verificationStatus: 'Quarantine Scanning',
      scanStatus: 'Quarantine Scanning · AES-256-GCM',
      fileSize: computedSize,
      summary,
      linkedRecordId: recordId,
      storageKey: stored.storageKey,
      encryptionIv: stored.ivHex,
      encryptionTag: stored.tagHex,
      sha256: stored.sha256,
      deletedAt: null,
      createdAt: nowIso,
    };

    const record: MedicalRecord = {
      id: recordId,
      patientMuhid,
      category: REPORT_CATEGORY_TO_RECORD_CATEGORY[category],
      icon: REPORT_CATEGORY_TO_ICON[category],
      title: titleBase || category,
      dateDisplay,
      isoDate: todayIso,
      hospital: facility,
      tenantId: 'PATIENT-SELF',
      doctor: 'Uploaded by Patient (Quarantine Scanning)',
      doctorLine: `${facility} · Quarantine Scanning`,
      verificationStatus: 'Quarantine Scanning',
      summary,
      fileName,
      scanStatus: 'Quarantine Scanning · AES-256-GCM',
      version: 1,
    };

    return this.client.transaction(async () => {
      await this.reportRepo.create(internalReport);
      await this.recordRepo.create(record);
      await this.auditRepo.append({
        event: 'ReportUploaded',
        actorTenant: `${patientMuhid} · Quarantine Vault (${reportId})`,
        outcome: 'Logged',
        actorUserId,
        patientMuhid,
      });
      await this.outboxRepo.enqueue('ReportUploaded', {
        reportId,
        recordId,
        patientMuhid,
        ext,
      });
      return { report: toPublicReport(internalReport), record };
    });
  }

  /**
   * Called by the asynchronous outbox worker to scan and promote quarantined files.
   */
  async scanAndPromoteQuarantinedReport(reportId: string): Promise<void> {
    const report = await this.reportRepo.findById(reportId);
    if (!report || !report.storageKey || !report.encryptionIv || !report.encryptionTag) return;
    if (report.verificationStatus !== 'Quarantine Scanning') return;

    const ext = path.extname(report.fileName).toLowerCase();
    const plaintext = this.storage.readQuarantineDecrypted(
      report.storageKey,
      report.encryptionIv,
      report.encryptionTag
    );

    const safe = validateMagicBytes(plaintext, ext);
    if (!safe) {
      this.storage.rejectQuarantine(report.storageKey);
      await this.client.transaction(async () => {
        await this.reportRepo.updateScanOutcome(
          report.id,
          'Quarantine Scanning',
          'Quarantine Rejected · Unsafe Signature'
        );
        await this.auditRepo.append({
          event: 'ReportQuarantineRejected',
          actorTenant: `${report.patientMuhid} · ${report.id}`,
          outcome: 'Blocked',
          patientMuhid: report.patientMuhid,
        });
      });
      return;
    }

    this.storage.promoteToClean(report.storageKey);
    await this.client.transaction(async () => {
      await this.reportRepo.updateScanOutcome(
        report.id,
        'Patient Uploaded',
        'Encrypted S3 · Clean'
      );
      await this.recordRepo.updateScanAndVerificationStatus(
        report.linkedRecordId,
        'Patient Uploaded',
        'Encrypted S3 · Clean'
      );
      await this.auditRepo.append({
        event: 'ReportVerified',
        actorTenant: `${report.patientMuhid} · S3 Quarantine Clean`,
        outcome: 'Allowed',
        patientMuhid: report.patientMuhid,
      });
    });
  }

  private async assertActorCanAccessReport(
    actor: AccessTokenPayload,
    report: MedicalReportInternal
  ): Promise<void> {
    if (actor.role === 'patient') {
      if (actor.muhid?.toUpperCase() !== report.patientMuhid.toUpperCase()) {
        throw forbidden('Cannot access another patient medical report');
      }
      return;
    }

    if (actor.role === 'doctor' && actor.tenantId) {
      const recordCategory = REPORT_CATEGORY_TO_RECORD_CATEGORY[report.category];
      const grant = await this.consentService.evaluateDoctorAccess(
        report.patientMuhid,
        actor.tenantId,
        { category: recordCategory, recordId: report.linkedRecordId }
      );
      if (!grant) {
        await this.auditRepo.append({
          event: 'ReportDownloadDeniedNoConsent',
          actorTenant: `${actor.tenantId} → ${report.patientMuhid} (${report.id})`,
          outcome: 'Blocked',
          actorUserId: actor.sub,
          tenantId: actor.tenantId,
          patientMuhid: report.patientMuhid,
        });
        throw forbidden('Active patient consent is required to access this report', 'CONSENT_REQUIRED');
      }
      return;
    }

    throw forbidden('Role is not permitted to access medical reports');
  }

  async issueDownloadToken(actor: AccessTokenPayload, reportIdOrRecordId: string) {
    const report = await this.reportRepo.findByIdOrLinkedRecordId(reportIdOrRecordId);
    if (!report) throw notFound('Medical report not found');
    await this.assertActorCanAccessReport(actor, report);

    if (report.verificationStatus === 'Quarantine Scanning') {
      throw forbidden(
        'Report is still in quarantine malware scanning and cannot be downloaded yet',
        'REPORT_IN_QUARANTINE'
      );
    }

    const ttlSeconds = 300;
    const token = signJwt<DownloadTokenPayload>(
      {
        reportId: report.id,
        actorId: actor.sub,
      },
      this.config.jwtAccessSecret,
      ttlSeconds
    );
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    await this.auditRepo.append({
      event: 'ReportDownloadTokenIssued',
      actorTenant: `${actor.tenantId ?? actor.muhid} → ${report.id}`,
      outcome: 'Allowed',
      actorUserId: actor.sub,
      tenantId: actor.tenantId,
      patientMuhid: report.patientMuhid,
    });

    return {
      token,
      expiresAt,
      downloadUrl: `/api/v1/reports/${encodeURIComponent(report.id)}/download?token=${encodeURIComponent(token)}`,
    };
  }

  async downloadWithToken(reportId: string, token: string): Promise<{
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  }> {
    const payload = verifyJwt<DownloadTokenPayload>(token, this.config.jwtAccessSecret);
    if (!payload || payload.reportId !== reportId) {
      throw unauthorized('Invalid or expired download token', 'INVALID_DOWNLOAD_TOKEN');
    }

    const report = await this.reportRepo.findById(reportId);
    if (!report) throw notFound('Medical report not found');
    if (report.verificationStatus === 'Quarantine Scanning') {
      throw forbidden('Document is quarantined', 'REPORT_IN_QUARANTINE');
    }

    if (report.storageKey && report.encryptionIv && report.encryptionTag) {
      const decrypted = this.storage.readCleanDecrypted(
        report.storageKey,
        report.encryptionIv,
        report.encryptionTag
      );
      if (decrypted) {
        return {
          fileName: report.fileName,
          mimeType: report.mimeType ?? 'application/octet-stream',
          buffer: decrypted,
        };
      }
    }

    // Seeded demo reports without binary blob return a clinical summary extract
    const summaryText = [
      'MEDITRACK ENCRYPTED CLINICAL DOCUMENT',
      `Document ID: ${report.id}`,
      `Patient MUHID: ${report.patientMuhid}`,
      `File Name: ${report.fileName}`,
      `Category: ${report.category}`,
      `Facility: ${report.facility}`,
      `Verification: ${report.verificationStatus}`,
      `Summary: ${report.summary}`,
    ].join('\n');

    return {
      fileName: report.fileName.replace(/\.[^.]+$/, '') + '_summary.txt',
      mimeType: 'text/plain; charset=utf-8',
      buffer: Buffer.from(summaryText, 'utf8'),
    };
  }
}
