import React, { useMemo, useState } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';

export function HospitalOperationsPage() {
  const { state, acknowledgeSOS, inviteDoctor } = useMediTrack();

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [docName, setDocName] = useState('');
  const [docReg, setDocReg] = useState('');
  const [docDept, setDocDept] = useState('Cardiology');
  const [inviteDone, setInviteDone] = useState(false);

  const tenantHospital = useMemo(
    () => state.hospitals.find((h) => h.tenantId === 'TENANT-BLR-014') ?? state.hospitals[0],
    [state.hospitals]
  );

  const tenantDoctors = useMemo(
    () => state.doctors.filter((d) => d.tenantId === 'TENANT-BLR-014'),
    [state.doctors]
  );

  const activeSosList = useMemo(
    () =>
      state.sosEvents.filter(
        (s) => s.tenantId === 'TENANT-BLR-014' && s.status === 'Active'
      ),
    [state.sosEvents]
  );

  const allTenantSos = useMemo(
    () => state.sosEvents.filter((s) => s.tenantId === 'TENANT-BLR-014'),
    [state.sosEvents]
  );

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !docReg.trim()) return;
    inviteDoctor({
      name: docName.trim(),
      registrationNumber: docReg.trim(),
      department: docDept,
    });
    setInviteDone(true);
    setDocName('');
    setDocReg('');
  };

  return (
    <PortalShell portal="hospital">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Hospital Tenant Operations
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Tenant-isolated staff directory, patient visits, verified records, and emergency SOS
              intake
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setInviteDone(false);
              setShowInviteModal(true);
            }}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span>Invite Doctor</span>
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* Metrics Row */}
          <section aria-label="Tenant Metrics" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <div className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Registered Doctors
              </span>
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {40 + tenantDoctors.length}
              </span>
            </div>
            <div className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Verified Records Contributed
              </span>
              <span className="font-headline text-headline-lg text-light-primary tabular-nums">
                {tenantHospital.verifiedRecordsCount.toLocaleString()}
              </span>
            </div>
            <div className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-tertiary flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-tertiary">
                Active Emergency SOS
              </span>
              <span className="font-headline text-headline-lg text-light-tertiary tabular-nums">
                {activeSosList.length}
              </span>
            </div>
          </section>

          {/* Emergency SOS Intake */}
          {allTenantSos.map((sos) => (
            <section
              key={sos.id}
              aria-label="Incoming Emergency SOS"
              className={`p-gutter-md rounded bg-light-surface-container-lowest border flex flex-wrap items-center justify-between gap-gutter-md ${
                sos.status === 'Active' ? 'border-light-tertiary' : 'border-light-outline-variant'
              }`}
            >
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span
                    className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                      sos.status === 'Active'
                        ? 'bg-light-tertiary text-light-on-tertiary'
                        : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    {sos.id}
                  </span>
                  <h2 className="font-title text-title-md text-light-on-surface">
                    MUHID {sos.patientMuhid} · {sos.bloodGroup} · {sos.allergies.join(', ')} Allergy
                  </h2>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Restricted emergency payload only · Contact: {sos.emergencyContact} · Logged to
                  tamper-evident audit trail
                </p>
              </div>
              {sos.status === 'Active' ? (
                <button
                  type="button"
                  onClick={() => acknowledgeSOS(sos.id)}
                  className="px-gutter-md py-gutter-xs rounded-sm bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container font-label text-label-md transition-colors duration-state-change"
                >
                  Acknowledge SOS
                </button>
              ) : (
                <span className="px-gutter-md py-gutter-xs rounded-sm bg-success-container text-on-success-container font-label text-label-md">
                  Acknowledged
                </span>
              )}
            </section>
          ))}

          {/* Registered Doctors Table */}
          <section
            aria-label="Registered Doctors"
            className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm"
          >
            <h2 className="font-title text-title-lg text-light-on-surface">
              Tenant Clinician Roster
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant text-light-on-surface-variant">
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Clinician</th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">
                      Registration
                    </th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">
                      Department
                    </th>
                    <th className="py-gutter-sm font-label text-label-sm">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {tenantDoctors.map((doc) => (
                    <tr key={doc.id}>
                      <td className="py-gutter-sm pr-gutter-md font-title text-title-md text-light-on-surface">
                        {doc.name}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {doc.registrationNumber}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface-variant">
                        {doc.department}
                      </td>
                      <td className="py-gutter-sm">
                        <span
                          className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                            doc.status === 'Active'
                              ? 'bg-success-container text-on-success-container'
                              : doc.status === 'Pending'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-light-error-container text-light-on-error-container'
                          }`}
                        >
                          {doc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      {/* Invite Doctor Modal */}
      {showInviteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-doc-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setShowInviteModal(false)}
        >
          <form
            onSubmit={handleInviteSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="invite-doc-title" className="font-headline text-title-lg text-light-on-surface">
                Invite Clinician to Tenant
              </h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                aria-label="Close invite modal"
                className="w-8 h-8 rounded-sm border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Invited clinicians are scoped to St. John&apos;s Medical Center (TENANT-BLR-014) and
              queued for Platform Admin credential verification.
            </p>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Clinician Name</span>
              <input
                type="text"
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="e.g., Dr. Rohan Deshpande"
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Medical Council Registration
              </span>
              <input
                type="text"
                required
                value={docReg}
                onChange={(e) => setDocReg(e.target.value)}
                placeholder="e.g., KMC-64120"
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Department</span>
              <select
                value={docDept}
                onChange={(e) => setDocDept(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
              >
                <option>Cardiology</option>
                <option>Pulmonology</option>
                <option>Emergency Medicine</option>
                <option>Internal Medicine</option>
              </select>
            </label>

            {inviteDone && (
              <div className="p-gutter-sm rounded-sm bg-success-container text-on-success-container font-body text-body-sm">
                Expiring invitation sent. Clinician added to roster pending Platform Admin
                verification.
              </div>
            )}

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Send Invitation
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalShell>
  );
}
