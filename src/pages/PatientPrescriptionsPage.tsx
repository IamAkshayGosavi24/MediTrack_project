import React, { useMemo, useState } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';
import { Prescription } from '../types/meditrack';

export function PatientPrescriptionsPage() {
  const { state, activePatient, navigate } = useMediTrack();
  const [historyRx, setHistoryRx] = useState<Prescription | null>(null);

  const patientPrescriptions = useMemo(
    () => state.prescriptions.filter((rx) => rx.patientMuhid === activePatient.muhid),
    [state.prescriptions, activePatient.muhid]
  );

  const activeList = patientPrescriptions.filter((rx) => rx.status === 'Active');
  const completedList = patientPrescriptions.filter((rx) => rx.status === 'Completed');

  return (
    <PortalShell portal="patient">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Digital Prescriptions
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Verified prescriptions with dosage schedules and immutable correction history
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('patient-appointments', 'patient')}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              calendar_add_on
            </span>
            <span>Book Follow-Up</span>
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* Active Prescription Cards */}
          {activeList.map((rx) => (
            <article
              key={rx.id}
              className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-primary flex flex-col gap-gutter-md"
            >
              <header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h2 className="font-title text-title-lg text-light-on-surface">{rx.title}</h2>
                    <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                      Active · v{rx.version}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {rx.doctorName} ({rx.doctorSpecialty}) · {rx.hospital} · Issued {rx.issuedDate}
                  </p>
                </div>
                <span className="font-mono text-mono-md text-light-primary tabular-nums">
                  {rx.id}
                </span>
              </header>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant text-light-on-surface-variant">
                      <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Medicine</th>
                      <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Dosage</th>
                      <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Frequency</th>
                      <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Duration</th>
                      <th className="py-gutter-sm font-label text-label-sm">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {rx.medicines.map((med, idx) => (
                      <tr key={`${rx.id}-${idx}`}>
                        <td className="py-gutter-sm pr-gutter-md font-title text-title-md text-light-on-surface">
                          {med.name}
                        </td>
                        <td className="py-gutter-sm pr-gutter-md font-mono text-mono-md text-light-on-surface tabular-nums">
                          {med.dosage}
                        </td>
                        <td className="py-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface-variant">
                          {med.frequency}
                        </td>
                        <td className="py-gutter-sm pr-gutter-md font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                          {med.duration}
                        </td>
                        <td className="py-gutter-sm font-body text-body-md text-light-on-surface-variant">
                          {med.instructions}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setHistoryRx(rx)}
                  className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary underline-offset-2 hover:underline text-left"
                >
                  Follow-up: {rx.followUpDate} · Prior version history retained in audit trail
                </button>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => navigate('patient-timeline', 'patient')}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
                  >
                    View in Timeline
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('patient-consent', 'patient')}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                  >
                    Share with Doctor
                  </button>
                </div>
              </footer>
            </article>
          ))}

          {/* Completed Prescriptions */}
          {completedList.map((rx) => (
            <article
              key={rx.id}
              className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface">{rx.title}</h2>
                  <span className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                    Completed
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {rx.doctorName} · {rx.hospital} · Issued {rx.issuedDate} · {rx.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryRx(rx)}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
              >
                Inspect Record
              </button>
            </article>
          ))}
        </div>
      </main>

      {/* Immutable Version & Prescription Detail Modal */}
      {historyRx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-history-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setHistoryRx(null)}
        >
          <div
            className="w-full max-w-lg rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                  {historyRx.id} · Version {historyRx.version}
                </span>
                <h2 id="rx-history-title" className="font-headline text-title-lg text-light-on-surface">
                  {historyRx.title} — Version History
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHistoryRx(null)}
                aria-label="Close prescription history"
                className="w-8 h-8 rounded-sm border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <p className="font-body text-body-md text-light-on-surface">
                <span className="font-label text-label-md">Diagnosis:</span> {historyRx.diagnosis}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {historyRx.clinicalNotes}
              </p>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Immutable Correction Trail
              </span>
              {historyRx.versionHistory.map((v) => (
                <div
                  key={v.version}
                  className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-sm text-light-primary">v{v.version}</span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {v.updatedAt}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface">{v.note}</p>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Signed by {v.updatedBy}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryRx(null)}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
