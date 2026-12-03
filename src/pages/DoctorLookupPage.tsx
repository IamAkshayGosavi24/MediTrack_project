import React, { useMemo, useState } from 'react';
import { DocumentPreviewModal, PreviewDoc } from '../components/DocumentPreviewModal';
import { MuhidQrSvg } from '../components/MuhidQrSvg';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';

export function DoctorLookupPage() {
  const { state, activePatient, navigate, requestPatientConsent, getDoctorConsentForPatient } =
    useMediTrack();

  const [muhidInput, setMuhidInput] = useState(activePatient.muhid);
  const [requestFeedback, setRequestFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);

  const targetPatient = useMemo(
    () => state.patients.find((p) => p.muhid.toUpperCase() === muhidInput.trim().toUpperCase()),
    [state.patients, muhidInput]
  );

  const activeConsent = useMemo(
    () => getDoctorConsentForPatient(muhidInput, 'TENANT-BLR-014'),
    [getDoctorConsentForPatient, muhidInput, state.consentGrants]
  );

  const permittedRecords = useMemo(() => {
    if (!targetPatient || !activeConsent) return [];
    return state.records.filter((rec) => {
      if (rec.patientMuhid !== targetPatient.muhid) return false;
      if (activeConsent.recordId && rec.id !== activeConsent.recordId) return false;
      return activeConsent.allowedCategories.includes(rec.category);
    });
  }, [state.records, targetPatient, activeConsent]);

  const handleRequestConsent = () => {
    const res = requestPatientConsent({
      patientMuhid: muhidInput,
      doctorName: 'Dr. Arvind Kulkarni',
      specialty: 'Pulmonology',
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      windowLabel: '24h window',
      scopeLabel: 'Lab Reports, Consultations & Prescriptions',
      allowedCategories: ['consultation', 'lab', 'prescription', 'discharge'],
    });
    setRequestFeedback(res);
  };

  return (
    <PortalShell portal="doctor">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Patient Identity &amp; Authorized History
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Enter MUHID or scan QR to request patient consent. Knowing the ID alone never grants
              access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('doctor-prescriptions', 'doctor')}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              prescriptions
            </span>
            <span>Write Diagnosis &amp; Rx</span>
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* MUHID Lookup & Access Request Bar */}
          <section
            aria-label="MUHID Search"
            className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-end gap-gutter-md"
          >
            <label className="flex-1 min-w-[220px] flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Patient MUHID</span>
              <input
                type="text"
                value={muhidInput}
                onChange={(e) => {
                  setMuhidInput(e.target.value);
                  setRequestFeedback(null);
                }}
                placeholder="MT-2026-048192"
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low text-light-on-surface font-mono text-mono-md border border-light-outline-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowQrScanner(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-lg text-light-on-surface transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                qr_code_scanner
              </span>
              <span>Scan QR</span>
            </button>
            <button
              type="button"
              onClick={handleRequestConsent}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                lock_open
              </span>
              <span>Request Consent</span>
            </button>
          </section>

          {requestFeedback && (
            <div
              role="status"
              className={`p-gutter-sm rounded-sm font-body text-body-sm ${
                requestFeedback.ok
                  ? 'bg-info-container text-on-info-container'
                  : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              {requestFeedback.message}
            </div>
          )}

          {/* Consent Policy Gate */}
          {!targetPatient ? (
            <section className="p-gutter-lg rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface">
                Patient Identity Not Found
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Verify the permanent MUHID or scan the patient&apos;s Digital Health Card QR code.
              </p>
            </section>
          ) : !activeConsent ? (
            <section
              aria-label="Consent Required"
              className="p-gutter-lg rounded bg-light-surface-container-lowest border border-light-tertiary flex flex-wrap items-center justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[20px] text-light-tertiary"
                    aria-hidden="true"
                  >
                    gpp_maybe
                  </span>
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Access Locked — Explicit Patient Consent Required
                  </h2>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  MUHID <span className="font-mono text-mono-sm">{targetPatient.muhid}</span>{' '}
                  located, but no active consent grant exists for St. John&apos;s Medical Center
                  (TENANT-BLR-014). Request patient approval to unlock authorized records.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestConsent}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
              >
                Send Consent Request
              </button>
            </section>
          ) : (
            <>
              {/* Authorized Patient Banner */}
              <section
                aria-label="Authorized Patient Summary"
                className="p-gutter-md rounded bg-light-surface-container-low border border-light-primary flex flex-wrap items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-wrap items-center gap-gutter-lg">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Patient
                    </span>
                    <span className="font-title text-title-md text-light-on-surface">
                      {targetPatient.name} · {targetPatient.ageGender} ·{' '}
                      {targetPatient.bloodGroup.replace(' Positive', '+').replace(' Negative', '-')}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Allergies
                    </span>
                    <span className="px-gutter-sm py-0.5 rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm">
                      {targetPatient.allergies.join(' · ')}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Consent Grant
                    </span>
                    <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                      Authorized until {activeConsent.expiryDisplay}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('doctor-prescriptions', 'doctor')}
                  className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                >
                  New Prescription
                </button>
              </section>

              {/* Cross-Hospital Authorized Records */}
              <section aria-label="Authorized Clinical Records" className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-lg text-light-on-surface tabular-nums">
                  Permitted Cross-Hospital Records ({permittedRecords.length})
                </h2>

                {permittedRecords.map((rec) => (
                  <article
                    key={rec.id}
                    className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {rec.title} · {rec.hospital.split(',')[0]}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {rec.dateDisplay} · {rec.summary.slice(0, 92)}
                        {rec.summary.length > 92 ? '...' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          id: rec.id,
                          title: rec.title,
                          fileName: rec.fileName,
                          subtitle: `${rec.dateDisplay} · ${rec.hospital}`,
                          verificationStatus: rec.verificationStatus,
                          clinician: rec.doctor,
                          summary: rec.summary,
                          scanStatus: rec.scanStatus,
                          muhid: targetPatient.muhid,
                        })
                      }
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
                    >
                      {rec.category === 'lab' ? 'Open Lab PDF' : 'Inspect Summary'}
                    </button>
                  </article>
                ))}
              </section>
            </>
          )}
        </div>
      </main>

      {/* QR Scanner Simulator Modal */}
      {showQrScanner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-scan-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setShowQrScanner(false)}
        >
          <div
            className="w-full max-w-sm rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="qr-scan-title" className="font-headline text-title-lg text-light-on-surface">
                Scan Patient MUHID QR
              </h2>
              <button
                type="button"
                onClick={() => setShowQrScanner(false)}
                aria-label="Close QR scanner"
                className="w-8 h-8 rounded-sm border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Select a presented Digital Health Card to populate the MUHID lookup field.
            </p>
            <div className="flex flex-col gap-gutter-sm">
              {state.patients.map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => {
                    setMuhidInput(pat.muhid);
                    setRequestFeedback(null);
                    setShowQrScanner(false);
                  }}
                  className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary flex items-center gap-gutter-sm text-left"
                >
                  <MuhidQrSvg muhid={pat.muhid} size={44} />
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface">
                      {pat.name}
                    </span>
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                      {pat.muhid}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </PortalShell>
  );
}
