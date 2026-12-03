import React, { useMemo } from 'react';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';

export function PatientConsentPage() {
  const {
    state,
    activePatient,
    approveConsentRequest,
    declineConsentRequest,
    revokeConsentGrant,
    revokeAllActiveGrants,
  } = useMediTrack();

  const requests = useMemo(
    () => state.consentRequests.filter((r) => r.patientMuhid === activePatient.muhid),
    [state.consentRequests, activePatient.muhid]
  );

  const pendingCount = requests.filter((r) => r.status === 'Pending').length;

  const grants = useMemo(
    () => state.consentGrants.filter((g) => g.patientMuhid === activePatient.muhid),
    [state.consentGrants, activePatient.muhid]
  );

  return (
    <PortalShell portal="patient">
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Consent &amp; Privacy
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Control cross-hospital access, set record-level expiry, and audit every retrieval
            </p>
          </div>
          <button
            type="button"
            onClick={revokeAllActiveGrants}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-tertiary text-light-on-tertiary border border-light-tertiary hover:bg-light-tertiary-container font-label text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              gpp_bad
            </span>
            <span>Revoke All Active Grants</span>
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* Pending Requests */}
          <section aria-label="Pending Consent Requests" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-lg text-light-on-surface tabular-nums">
              Pending Access Requests ({pendingCount})
            </h2>

            {requests.length === 0 ? (
              <div className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface-variant">
                No access requests for {activePatient.muhid}.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {requests.map((req) => (
                  <article
                    key={req.id}
                    className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm"
                  >
                    {req.status === 'Pending' ? (
                      <>
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <h3 className="font-title text-title-md text-light-on-surface">
                            {req.doctorName} · {req.specialty}
                          </h3>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {req.windowLabel}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {req.hospital} · Scope: {req.scopeLabel}
                        </p>
                        <div className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                          <button
                            type="button"
                            onClick={() => approveConsentRequest(req.id)}
                            className="flex-1 px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change"
                          >
                            Approve Access
                          </button>
                          <button
                            type="button"
                            onClick={() => declineConsentRequest(req.id)}
                            className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
                          >
                            Decline
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-title text-title-md text-light-on-surface">
                            {req.doctorName} · {req.specialty}
                          </span>
                          <span
                            className={`font-label text-label-md ${
                              req.status === 'Approved' ? 'text-success' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {req.status === 'Approved'
                              ? 'Access approved and logged'
                              : 'Request declined'}
                          </span>
                        </div>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {req.hospital}
                        </span>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Active Grants & Audit Log */}
          <section
            aria-label="Active Access Grants"
            className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm"
          >
            <h2 className="font-title text-title-lg text-light-on-surface">
              Active Grants &amp; Access Audit Log
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant text-light-on-surface-variant">
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">
                      Clinician / Organization
                    </th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">
                      Permitted Scope
                    </th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Expiry</th>
                    <th className="py-gutter-sm pr-gutter-md font-label text-label-sm">Status</th>
                    <th className="py-gutter-sm font-label text-label-sm">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {grants.map((grant) => (
                    <tr key={grant.id}>
                      <td className="py-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface">
                        {grant.recipientLabel}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md font-body text-body-sm text-light-on-surface-variant">
                        {grant.scopeLabel}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {grant.expiryDisplay}
                      </td>
                      <td className="py-gutter-sm pr-gutter-md">
                        <span
                          className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                            grant.status === 'Active'
                              ? 'bg-success-container text-on-success-container'
                              : grant.status === 'Revoked'
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-light-surface-container text-light-on-surface-variant'
                          }`}
                        >
                          {grant.status}
                        </span>
                      </td>
                      <td className="py-gutter-sm">
                        {grant.status === 'Active' ? (
                          <button
                            type="button"
                            onClick={() => revokeConsentGrant(grant.id)}
                            className="px-gutter-sm py-0.5 rounded-sm bg-light-tertiary text-light-on-tertiary hover:bg-light-tertiary-container font-label text-label-sm transition-colors duration-state-change"
                          >
                            Revoke
                          </button>
                        ) : grant.status === 'Revoked' ? (
                          <span className="px-gutter-sm py-0.5 rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm">
                            Revoked
                          </span>
                        ) : (
                          <span className="font-mono text-mono-sm text-light-on-surface-variant">
                            Logged
                          </span>
                        )}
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
