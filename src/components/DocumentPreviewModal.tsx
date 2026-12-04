import React from 'react';
import { Prescription } from '../types/meditrack';
import { createPrescriptionPdf } from '../utils/prescriptionPdf';

export interface PreviewDoc {
  id: string;
  title: string;
  fileName: string;
  subtitle: string;
  verificationStatus: string;
  clinician: string;
  summary: string;
  scanStatus: string;
  muhid: string;
  patientName?: string;
  isPrescription?: boolean;
  prescription?: Prescription;
}

export function DocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: PreviewDoc | null;
  onClose: () => void;
}) {
  if (!doc) return null;

  const handleDownload = () => {
    if (doc.isPrescription) {
      const rx = doc.prescription;
      const pdf = createPrescriptionPdf({
        id: rx?.id ?? doc.id,
        title: rx?.title ?? doc.title,
        patientName: doc.patientName ?? 'Patient',
        patientMuhid: doc.muhid,
        doctorName: rx?.doctorName ?? doc.clinician,
        hospital: rx?.hospital ?? doc.subtitle,
        issuedDate: rx?.issuedDate ?? doc.subtitle,
        verificationStatus: doc.verificationStatus,
        diagnosis: rx?.diagnosis ?? doc.summary,
        followUpDate: rx?.followUpDate,
        clinicalNotes: rx?.clinicalNotes ?? doc.summary,
        medicines: rx?.medicines ?? [],
        version: rx?.version,
      });
      const blob = new Blob([pdf], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName.replace(/\.[^.]+$/, '') + '.pdf';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const content = [
      `MEDITRACK ENCRYPTED CLINICAL DOCUMENT`,
      `====================================`,
      `Document ID: ${doc.id}`,
      `Patient MUHID: ${doc.muhid}`,
      `File Name: ${doc.fileName}`,
      `Title: ${doc.title}`,
      `Origin: ${doc.subtitle}`,
      `Clinician / Source: ${doc.clinician}`,
      `Verification: ${doc.verificationStatus}`,
      `Storage Integrity: ${doc.scanStatus}`,
      ``,
      `Clinical Summary:`,
      doc.summary,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName.replace(/\.[^.]+$/, '') + '_summary.txt';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <span className="font-mono text-mono-sm text-light-primary tabular-nums">
              {doc.id} · Signed S3 View (5m TTL)
            </span>
            <h2 id="doc-preview-title" className="font-headline text-title-lg text-light-on-surface">
              {doc.title}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">{doc.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document preview"
            className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
                picture_as_pdf
              </span>
              <span className="font-mono text-mono-md text-light-on-surface truncate">
                {doc.fileName}
              </span>
            </div>
            <span
              className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                doc.verificationStatus === 'Provider Verified'
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {doc.verificationStatus}
            </span>
          </div>

          <div className="h-px bg-light-outline-variant" />

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Patient MUHID &amp; Clinician
            </span>
            <span className="font-body text-body-md text-light-on-surface">
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">{doc.muhid}</span> ·{' '}
              {doc.clinician}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Clinical Extract
            </span>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {doc.summary}
            </p>
          </div>

          <div className="flex items-center justify-between pt-gutter-xs text-light-on-surface-variant">
            <span className="font-mono text-mono-sm">{doc.scanStatus}</span>
            <span className="font-mono text-mono-sm">KMS AES-256</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
            </span>
            <span>{doc.isPrescription ? 'Download Prescription PDF' : 'Download Summary'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
