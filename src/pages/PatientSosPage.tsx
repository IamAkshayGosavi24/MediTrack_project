import React, { useState } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';
import { EmergencySOS } from '../types/meditrack';

export function PatientSosPage() {
  const { activePatient, navigate, triggerEmergencySOS } = useMediTrack();
  const [receivingHospital, setReceivingHospital] = useState(
    "St. John's Medical Center — Emergency Dept"
  );
  const [dispatchedSos, setDispatchedSos] = useState<EmergencySOS | null>(null);

  const handleDispatch = () => {
    const sos = triggerEmergencySOS(receivingHospital);
    setDispatchedSos(sos);
  };

  return (
    <PortalShell portal="patient">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-tertiary">Emergency SOS</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Share restricted critical summary with participating hospitals. Audited and not a
              replacement for 108/112.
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
          {/* Left: Permitted Emergency Summary */}
          <section
            aria-label="Permitted Emergency Summary"
            className="lg:col-span-6 p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md"
          >
            <h2 className="font-title text-title-lg text-light-on-surface">
              Permitted Emergency Payload
            </h2>

            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Blood Group
                </span>
                <span className="font-title text-title-lg text-light-tertiary tabular-nums">
                  {activePatient.bloodGroup}
                </span>
              </div>
              <div className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  MUHID
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {activePatient.muhid}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Critical Allergies
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {activePatient.allergies.map((allergy) => (
                  <span
                    key={allergy}
                    className="px-gutter-sm py-0.5 rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-md"
                  >
                    {allergy === 'Penicillin' ? 'Penicillin (Anaphylaxis)' : allergy}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Active Conditions
              </span>
              <span className="font-body text-body-md text-light-on-surface">
                {activePatient.chronicConditions}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Emergency Contact
              </span>
              <span className="font-body text-body-md text-light-on-surface">
                {activePatient.emergencyContact}
              </span>
            </div>
          </section>

          {/* Right: Trigger SOS Request */}
          <section
            aria-label="Trigger SOS Request"
            className="lg:col-span-6 p-gutter-md rounded bg-light-surface-container-lowest border border-light-tertiary flex flex-col gap-gutter-md"
          >
            <h2 className="font-title text-title-lg text-light-tertiary">
              Dispatch Emergency Access
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Select a participating hospital to transmit your emergency profile. Full clinical
              history remains locked unless explicitly consented.
            </p>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Receiving Hospital
              </span>
              <select
                value={receivingHospital}
                onChange={(e) => setReceivingHospital(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant"
              >
                <option>St. John&apos;s Medical Center — Emergency Dept</option>
                <option>Manipal Hospital, Old Airport Road</option>
                <option>Fortis Memorial Hospital</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleDispatch}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                emergency
              </span>
              <span>Send Audited Emergency SOS</span>
            </button>

            {dispatchedSos && (
              <div
                className="p-gutter-sm rounded-sm bg-light-error-container text-light-on-error-container font-body text-body-sm"
                role="alert"
              >
                Emergency SOS dispatched to {dispatchedSos.receivingHospital}. Access event logged
                under {dispatchedSos.id}.
              </div>
            )}
          </section>
        </div>
      </main>
    </PortalShell>
  );
}
