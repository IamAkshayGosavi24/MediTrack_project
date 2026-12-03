import React, { useState } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';
import { Prescription } from '../types/meditrack';

export function DoctorPrescriptionsPage() {
  const { activePatient, navigate, finalizePrescription } = useMediTrack();

  const [diagnosis, setDiagnosis] = useState('Mild Intermittent Asthma — Follow-up');
  const [followUpDate, setFollowUpDate] = useState('2026-12-24');
  const [medicineName, setMedicineName] = useState('Budesonide / Formoterol');
  const [dosage, setDosage] = useState('200 mcg');
  const [frequency, setFrequency] = useState('1 puff twice daily');
  const [duration, setDuration] = useState('30 days');
  const [clinicalNotes, setClinicalNotes] = useState(
    '1 puff twice daily. Rinse mouth after inhalation. Avoid cold air triggers.'
  );
  const [publishedRx, setPublishedRx] = useState<Prescription | null>(null);

  const handleFinalize = (e: React.FormEvent) => {
    e.preventDefault();
    const rx = finalizePrescription({
      patientMuhid: activePatient.muhid,
      diagnosis,
      followUpDate,
      medicines: [
        {
          name: medicineName,
          dosage,
          frequency,
          duration,
          instructions: clinicalNotes,
        },
      ],
      clinicalNotes,
    });
    setPublishedRx(rx);
  };

  return (
    <PortalShell portal="doctor">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Clinical Diagnosis &amp; Digital Prescription
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Patient: {activePatient.name} ({activePatient.muhid}) · Finalized prescriptions join
              timeline with versioned audit trail
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('doctor-lookup', 'doctor')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Patient History</span>
          </button>
        </header>

        <div className="p-gutter-lg max-w-4xl flex flex-col gap-gutter-lg">
          <form
            onSubmit={handleFinalize}
            className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Primary Diagnosis
                </span>
                <input
                  type="text"
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Follow-Up Date
                </span>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md border border-light-outline-variant"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-gutter-sm">
              <label className="md:col-span-2 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Medicine</span>
                <input
                  type="text"
                  required
                  value={medicineName}
                  onChange={(e) => setMedicineName(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Dosage</span>
                <input
                  type="text"
                  required
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md border border-light-outline-variant"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Frequency</span>
                <input
                  type="text"
                  required
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Duration</span>
                <input
                  type="text"
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md border border-light-outline-variant"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Clinical Notes &amp; Patient Instructions
              </span>
              <textarea
                rows={3}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Idempotent clinical write · Signed by Dr. Arvind Kulkarni
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check_circle
                </span>
                <span>Finalize &amp; Publish to Timeline</span>
              </button>
            </div>

            {publishedRx && (
              <div
                className="p-gutter-sm rounded-sm bg-success-container text-on-success-container font-body text-body-sm flex flex-wrap items-center justify-between gap-gutter-sm"
                role="status"
              >
                <span>
                  Prescription {publishedRx.id} finalized and appended to {activePatient.name}
                  &apos;s timeline.
                </span>
                <button
                  type="button"
                  onClick={() => navigate('patient-timeline', 'patient')}
                  className="font-label text-label-sm underline"
                >
                  Inspect in Patient Timeline
                </button>
              </div>
            )}
          </form>
        </div>
      </main>
    </PortalShell>
  );
}
