import React, { useMemo, useRef, useState } from 'react';
import { DocumentPreviewModal, PreviewDoc } from '../components/DocumentPreviewModal';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';
import { MedicalReport } from '../types/meditrack';

export function PatientReportsPage() {
  const { state, activePatient, navigate, uploadMedicalReport } = useMediTrack();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [selectedFileSize, setSelectedFileSize] = useState<string>('');
  const [category, setCategory] = useState<MedicalReport['category']>('Laboratory Result');
  const [facility, setFacility] = useState('');
  const [uploadState, setUploadState] = useState<'idle' | 'scanning' | 'done'>('idle');
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);

  const patientReports = useMemo(
    () => state.reports.filter((r) => r.patientMuhid === activePatient.muhid),
    [state.reports, activePatient.muhid]
  );

  const verifiedCount = patientReports.filter(
    (r) => r.verificationStatus === 'Provider Verified'
  ).length;
  const uploadedCount = patientReports.length - verifiedCount;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    const kb = Math.max(12, Math.round(file.size / 1024));
    setSelectedFileSize(kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    setUploadState('idle');
  };

  const handleUploadSubmit = () => {
    const fileName = selectedFileName || `HbA1c_FollowUp_${new Date().getFullYear()}.pdf`;
    const fileSize = selectedFileSize || '540 KB';

    setUploadState('scanning');
    setTimeout(() => {
      uploadMedicalReport({
        fileName,
        fileSize,
        category,
        facility: facility.trim() || 'Apollo Diagnostics, Bengaluru',
      });
      setUploadState('done');
      setSelectedFileName('');
      setSelectedFileSize('');
      setFacility('');
    }, 350);
  };

  return (
    <PortalShell portal="patient">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Medical Reports
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Upload PDF, JPG, or PNG reports into encrypted quarantine and review verified
              documents
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('patient-timeline', 'patient')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Timeline</span>
          </button>
        </header>

        <div className="p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left: Upload Form */}
          <section
            aria-label="Upload Medical Report"
            className="lg:col-span-5 p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md"
          >
            <h2 className="font-title text-title-lg text-light-on-surface">Upload New Report</h2>

            <div className="p-gutter-lg rounded bg-light-surface-container-low border border-dashed border-light-outline flex flex-col items-center text-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[28px] text-light-primary" aria-hidden="true">
                cloud_upload
              </span>
              <p className="font-title text-title-md text-light-on-surface">
                {selectedFileName ? selectedFileName : 'Select PDF, JPG, or PNG file'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {selectedFileSize
                  ? `Ready for S3 quarantine (${selectedFileSize})`
                  : 'Files enter S3 quarantine for malware scanning before becoming available.'}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
              >
                Choose File
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Report Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MedicalReport['category'])}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option>Laboratory Result</option>
                <option>Imaging / Radiology</option>
                <option>Discharge Summary</option>
                <option>Vaccination Record</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Diagnostic Lab or Hospital
              </span>
              <input
                type="text"
                value={facility}
                onChange={(e) => setFacility(e.target.value)}
                placeholder="e.g., Apollo Diagnostics, Bengaluru"
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <button
              type="button"
              onClick={handleUploadSubmit}
              disabled={uploadState === 'scanning'}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change disabled:opacity-70"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span>
                {uploadState === 'scanning' ? 'Scanning in S3 Quarantine...' : 'Upload & Scan Report'}
              </span>
            </button>

            {uploadState === 'done' && (
              <div
                className="p-gutter-sm rounded-sm bg-success-container text-on-success-container font-body text-body-sm"
                role="status"
              >
                Report queued in S3 quarantine. Malware scan passed and linked to{' '}
                {activePatient.muhid}.
              </div>
            )}
          </section>

          {/* Right: Stored Reports Vault */}
          <section aria-label="Stored Medical Reports" className="lg:col-span-7 flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface tabular-nums">
                Stored Reports ({patientReports.length})
              </h2>
              <div className="flex items-center gap-gutter-xs">
                <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                  {verifiedCount} Provider Verified
                </span>
                <span className="px-gutter-sm py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums">
                  {uploadedCount} Patient Uploaded
                </span>
              </div>
            </div>

            {patientReports.map((report) => {
              const isVerified = report.verificationStatus === 'Provider Verified';
              const isImage = report.category === 'Imaging / Radiology';
              return (
                <article
                  key={report.id}
                  className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className={`material-symbols-outlined text-[22px] shrink-0 ${
                        isVerified ? 'text-light-primary' : 'text-warning'
                      }`}
                      aria-hidden="true"
                    >
                      {isImage ? 'image' : 'picture_as_pdf'}
                    </span>
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <h3 className="font-title text-title-md text-light-on-surface">
                          {report.fileName}
                        </h3>
                        <span
                          className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                            isVerified
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {report.verificationStatus}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {report.category} · {report.facility} · {report.dateDisplay}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          id: report.id,
                          title: report.category,
                          fileName: report.fileName,
                          subtitle: `${report.dateDisplay} · ${report.facility}`,
                          verificationStatus: report.verificationStatus,
                          clinician: report.facility,
                          summary: report.summary,
                          scanStatus: report.scanStatus,
                          muhid: activePatient.muhid,
                        })
                      }
                      className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('patient-consent', 'patient')}
                      className="px-gutter-sm py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                    >
                      Share
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </main>

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </PortalShell>
  );
}
