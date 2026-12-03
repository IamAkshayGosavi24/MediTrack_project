import React, { useMemo, useState } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';

export function AdminAuditPage() {
  const { state, setHospitalStatus, setDoctorStatus } = useMediTrack();
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'Allowed' | 'Blocked' | 'Logged'>(
    'ALL'
  );

  const hospitalsForQueue = useMemo(
    () => state.hospitals.filter((h) => h.tenantId !== 'TENANT-BLR-014'),
    [state.hospitals]
  );

  const doctorsForQueue = useMemo(
    () =>
      state.doctors.filter(
        (d) => d.id === 'DOC-03' || d.status === 'Pending' || d.status === 'Rejected'
      ),
    [state.doctors]
  );

  const filteredAudits = useMemo(() => {
    if (outcomeFilter === 'ALL') return state.auditEvents;
    return state.auditEvents.filter((a) => a.outcome === outcomeFilter);
  }, [state.auditEvents, outcomeFilter]);

  return (
    <PortalShell portal="admin">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Platform Governance &amp; Audit
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Verify clinicians, onboard hospital tenants, and monitor tamper-evident security
              events
            </p>
          </div>
          <span className="px-gutter-sm py-1 rounded-sm bg-success-container text-on-success-container font-mono text-mono-sm">
            99.9% Uptime · 0 Cross-Tenant Leaks
          </span>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* Onboarding & Verification Queue */}
          <section
            aria-label="Verification Queue"
            className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
          >
            {hospitalsForQueue.map((hosp) => (
              <article
                key={hosp.id}
                className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {hosp.name} · Hospital Onboarding
                  </h2>
                  <span
                    className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                      hosp.status === 'Active'
                        ? 'bg-success-container text-on-success-container'
                        : hosp.status === 'Suspended'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {hosp.status}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {hosp.city} · {hosp.accreditation} · Tenant ID: {hosp.tenantId}
                </p>
                <div className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <button
                    type="button"
                    disabled={hosp.status === 'Active'}
                    onClick={() => setHospitalStatus(hosp.id, 'Active')}
                    className={`flex-1 px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ${
                      hosp.status === 'Active'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                    }`}
                  >
                    {hosp.status === 'Active'
                      ? 'Verified & Active'
                      : 'Approve & Activate Tenant'}
                  </button>
                  <button
                    type="button"
                    disabled={hosp.status === 'Suspended'}
                    onClick={() => setHospitalStatus(hosp.id, 'Suspended')}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-tertiary disabled:opacity-60"
                  >
                    {hosp.status === 'Suspended' ? 'Suspended' : 'Suspend'}
                  </button>
                </div>
              </article>
            ))}

            {doctorsForQueue.map((doc) => (
              <article
                key={doc.id}
                className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {doc.name} · Doctor Verification
                  </h2>
                  <span
                    className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                      doc.status === 'Active'
                        ? 'bg-success-container text-on-success-container'
                        : doc.status === 'Rejected'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {doc.registrationNumber} · {doc.department} · {doc.hospitalName}
                </p>
                <div className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <button
                    type="button"
                    disabled={doc.status === 'Active'}
                    onClick={() => setDoctorStatus(doc.id, 'Active')}
                    className={`flex-1 px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ${
                      doc.status === 'Active'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                    }`}
                  >
                    {doc.status === 'Active' ? 'Verified & Active' : 'Verify Credentials'}
                  </button>
                  <button
                    type="button"
                    disabled={doc.status === 'Rejected'}
                    onClick={() => setDoctorStatus(doc.id, 'Rejected')}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-tertiary disabled:opacity-60"
                  >
                    {doc.status === 'Rejected' ? 'Rejected' : 'Reject'}
                  </button>
                </div>
              </article>
            ))}
          </section>

          {/* Tamper-Evident Security Audit Logs */}
          <section
            aria-label="Security Audit Logs"
            className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Recent Security &amp; Consent Audit Events
              </h2>
              <div className="flex items-center gap-gutter-xs">
                {(['ALL', 'Allowed', 'Blocked', 'Logged'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOutcomeFilter(f)}
                    className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm border transition-colors duration-state-change ${
                      outcomeFilter === f
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
                    }`}
                  >
                    {f === 'ALL' ? `All (${state.auditEvents.length})` : f}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant text-light-on-surface-variant">
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Timestamp</th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Event</th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">
                      Actor / Tenant
                    </th>
                    <th className="py-gutter-sm font-label text-label-sm">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredAudits.map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-gutter-sm pr-gutter-md font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {ev.timestamp}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md font-mono text-mono-sm text-light-on-surface">
                        {ev.event}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md font-body text-body-sm text-light-on-surface-variant">
                        {ev.actorTenant}
                      </td>
                      <td className="py-gutter-sm">
                        <span
                          className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                            ev.outcome === 'Allowed'
                              ? 'bg-success-container text-on-success-container'
                              : ev.outcome === 'Blocked'
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-info-container text-on-info-container'
                          }`}
                        >
                          {ev.outcome}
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
    </PortalShell>
  );
}
