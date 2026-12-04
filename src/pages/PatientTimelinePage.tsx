import React, { useMemo, useState } from 'react';
import { DocumentPreviewModal, PreviewDoc } from '../components/DocumentPreviewModal';
import { MuhidQrSvg } from '../components/MuhidQrSvg';
import { PortalShell } from '../components/PortalShell';
import { useMediTrack } from '../context/MediTrackContext';
import { RecordCategory } from '../types/meditrack';

export function PatientTimelinePage() {
  const {
    state,
    activePatient,
    navigate,
    approveConsentRequest,
    declineConsentRequest,
    grantRecordSpecificAccess,
  } = useMediTrack();

  const patientRecords = useMemo(
    () => state.records.filter((r) => r.patientMuhid === activePatient.muhid),
    [state.records, activePatient.muhid]
  );

  const [activeFilter, setActiveFilter] = useState<'all' | RecordCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    patientRecords[0]?.id ?? 'REC-2026-8841'
  );
  const [showQrModal, setShowQrModal] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareRecipient, setShareRecipient] = useState("Dr. Meera Nair · Fortis Memorial Hospital");
  const [shareExpiry, setShareExpiry] = useState('24h window (04 Dec 2026)');
  const [shareConfirmed, setShareConfirmed] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = patientRecords.filter((rec) => {
      const matchesCat = activeFilter === 'all' || rec.category === activeFilter;
      const matchesQuery =
        !q ||
        rec.title.toLowerCase().includes(q) ||
        rec.hospital.toLowerCase().includes(q) ||
        rec.doctor.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
    return [...list].sort((a, b) =>
      sortOrder === 'newest'
        ? b.isoDate.localeCompare(a.isoDate)
        : a.isoDate.localeCompare(b.isoDate)
    );
  }, [patientRecords, activeFilter, searchQuery, sortOrder]);

  const selectedRecord =
    patientRecords.find((r) => r.id === selectedRecordId) ?? filteredRecords[0] ?? patientRecords[0];

  const pendingRequests = state.consentRequests.filter(
    (r) => r.patientMuhid === activePatient.muhid && r.status === 'Pending'
  );
  const topPending = pendingRequests[0];

  const filterOptions: { key: 'all' | RecordCategory; label: string }[] = [
    { key: 'all', label: `All Records (${patientRecords.length})` },
    { key: 'consultation', label: 'Consultations' },
    { key: 'lab', label: 'Lab Reports' },
    { key: 'prescription', label: 'Prescriptions' },
    { key: 'discharge', label: 'Discharge Summaries' },
  ];

  const handleOpenPreview = () => {
    if (!selectedRecord) return;
    setPreviewDoc({
      id: selectedRecord.id,
      title: selectedRecord.title,
      fileName: selectedRecord.fileName,
      subtitle: `${selectedRecord.dateDisplay} · ${selectedRecord.hospital}`,
      verificationStatus: selectedRecord.verificationStatus,
      clinician: selectedRecord.doctor,
      summary: selectedRecord.summary,
      scanStatus: selectedRecord.scanStatus,
      muhid: activePatient.muhid,
      patientName: activePatient.name,
      isPrescription: selectedRecord.category === 'prescription',
      prescription: selectedRecord.prescriptionId
        ? state.prescriptions.find((rx) => rx.id === selectedRecord.prescriptionId)
        : undefined,
    });
  };

  const handleGrantSpecific = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    const tenantId = shareRecipient.includes('Fortis')
      ? 'TENANT-BLR-021'
      : shareRecipient.includes('Manipal')
        ? 'TENANT-BLR-003'
        : 'TENANT-BLR-014';

    grantRecordSpecificAccess({
      recipientLabel: shareRecipient,
      tenantId,
      scopeLabel: `Record ${selectedRecord.id} (${selectedRecord.title})`,
      allowedCategories: [selectedRecord.category],
      expiryDisplay: shareExpiry.includes('24h') ? '04 Dec 2026' : '10 Dec 2026',
      recordId: selectedRecord.id,
    });
    setShareConfirmed(true);
  };

  return (
    <PortalShell portal="patient">
      {/* Center Main Workspace */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-lowest border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Medical Timeline
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Unified lifetime clinical history across participating hospitals
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <label className="flex items-center">
              <span className="sr-only">Search medical history</span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search diagnosis, doctor, or hospital..."
                  className="w-64 pl-9 pr-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant border border-light-outline-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </div>
            </label>

            <button
              type="button"
              onClick={() => navigate('patient-reports', 'patient')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span className="font-label text-label-lg">Upload Report</span>
            </button>
          </div>
        </header>

        {/* Workspace Body */}
        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          {/* Digital Health Identity Strip */}
          <section
            aria-label="Digital Health Identity"
            className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex flex-wrap items-center gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Permanent MUHID
                </span>
                <div className="flex items-center gap-gutter-xs">
                  <span className="font-mono text-mono-md text-light-primary tabular-nums">
                    {activePatient.muhid}
                  </span>
                  <span
                    className="material-symbols-outlined text-[16px] text-success"
                    aria-label="Verified identity"
                  >
                    verified
                  </span>
                </div>
              </div>

              <div className="h-8 w-px bg-light-outline-variant hidden sm:block" />

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Blood Group
                </span>
                <span className="font-title text-title-md text-light-on-surface tabular-nums">
                  {activePatient.bloodGroup}
                </span>
              </div>

              <div className="h-8 w-px bg-light-outline-variant hidden sm:block" />

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Known Allergies
                </span>
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  {activePatient.allergies.map((allergy) => (
                    <span
                      key={allergy}
                      className="px-gutter-sm py-0.5 rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm"
                    >
                      {allergy}
                    </span>
                  ))}
                </div>
              </div>

              <div className="h-8 w-px bg-light-outline-variant hidden sm:block" />

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Chronic Conditions
                </span>
                <span className="font-body text-body-md text-light-on-surface">
                  {activePatient.chronicConditions}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-light-outline-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                qr_code_2
              </span>
              <span>Show MUHID QR</span>
            </button>
          </section>

          {/* Timeline Filter Bar */}
          <section
            aria-label="Timeline Filters"
            className="flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <div
              className="flex flex-wrap items-center gap-gutter-sm"
              role="group"
              aria-label="Filter by record type"
            >
              {filterOptions.map((opt) => {
                const active = activeFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveFilter(opt.key)}
                    className={`inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full border font-label text-label-md transition-colors duration-state-change whitespace-nowrap ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-primary hover:text-light-on-surface'
                    }`}
                  >
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
              className="font-mono text-mono-sm text-light-on-surface-variant hover:text-light-primary tabular-nums transition-colors duration-state-change"
            >
              Sorted: {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
            </button>
          </section>

          {/* Chronological Medical Timeline */}
          <section aria-label="Chronological Medical Records" className="flex flex-col gap-gutter-sm">
            {filteredRecords.length === 0 ? (
              <div className="p-gutter-lg rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col items-center text-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[28px] text-light-on-surface-variant"
                  aria-hidden="true"
                >
                  search_off
                </span>
                <p className="font-title text-title-md text-light-on-surface">
                  No matching medical records
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Adjust your category filter or search query, or upload an external report.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredRecords.map((rec) => {
                const isSelected = selectedRecord?.id === rec.id;
                const isVerified = rec.verificationStatus === 'Provider Verified';
                return (
                  <div
                    key={rec.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedRecordId(rec.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRecordId(rec.id);
                      }
                    }}
                    className={`p-gutter-md rounded border flex flex-col gap-gutter-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ${
                      isSelected
                        ? 'bg-light-surface-container-low border-light-primary'
                        : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
                    }`}
                  >
                    <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            isVerified ? 'text-light-primary' : 'text-warning'
                          }`}
                          aria-hidden="true"
                        >
                          {rec.icon}
                        </span>
                        <h2 className="font-title text-title-md text-light-on-surface">
                          {rec.title}
                        </h2>
                      </div>
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          role="status"
                          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                            isVerified
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {isVerified && (
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              verified
                            </span>
                          )}
                          <span>{rec.verificationStatus}</span>
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {rec.dateDisplay}
                        </span>
                      </div>
                    </header>
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {rec.doctorLine}
                      </p>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {rec.id}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      </main>

      {/* Right Sticky Inspector Pane */}
      <aside
        aria-label="Consent Requests and Record Inspector"
        className="w-full lg:w-[360px] shrink-0 bg-light-surface-container-low border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col gap-gutter-lg"
      >
        {/* Pending Consent Request */}
        <section aria-label="Pending Consent Request" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Pending Consent
            </h2>
            <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
              {pendingRequests.length} awaiting
            </span>
          </div>

          {topPending ? (
            <article className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-sm">
              <header className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    {topPending.doctorName}
                  </h3>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {topPending.windowLabel}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {topPending.specialty} · {topPending.hospital}
                </p>
              </header>
              <div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Requests read access to {topPending.scopeLabel}.
                </p>
              </div>
              <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => approveConsentRequest(topPending.id)}
                  className="flex-1 px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
                >
                  Approve Access
                </button>
                <button
                  type="button"
                  onClick={() => declineConsentRequest(topPending.id)}
                  className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change"
                >
                  Decline
                </button>
              </footer>
            </article>
          ) : (
            <article className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm text-success">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-label text-label-md">All consent requests reviewed</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('patient-consent', 'patient')}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Manage
              </button>
            </article>
          )}
        </section>

        {/* Selected Record Detail Inspector */}
        {selectedRecord && (
          <section aria-label="Selected Record Details" className="flex flex-col gap-gutter-sm flex-1">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Record Inspector
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {selectedRecord.id}
              </span>
            </div>

            <article className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md">
              <header className="flex flex-col gap-gutter-xs pb-gutter-sm border-b border-light-outline-variant">
                <span
                  className={`inline-flex self-start items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                    selectedRecord.verificationStatus === 'Provider Verified'
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-warning-container text-on-warning-container'
                  }`}
                >
                  {selectedRecord.verificationStatus}
                </span>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {selectedRecord.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedRecord.dateDisplay} · {selectedRecord.hospital}
                </p>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Attending Clinician
                  </span>
                  <span className="font-body text-body-md text-light-on-surface">
                    {selectedRecord.doctor}
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Clinical Summary
                  </span>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {selectedRecord.summary}
                  </p>
                </div>

                <div className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className="material-symbols-outlined text-[18px] text-light-primary shrink-0"
                      aria-hidden="true"
                    >
                      picture_as_pdf
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-mono text-mono-sm text-light-on-surface truncate">
                        {selectedRecord.fileName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {selectedRecord.scanStatus}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenPreview}
                    className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary transition-colors duration-state-change shrink-0"
                  >
                    Preview
                  </button>
                </div>
              </div>

              <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => {
                    setShareConfirmed(false);
                    setShowShareModal(true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    share
                  </span>
                  <span>Grant Specific Access</span>
                </button>
              </footer>
            </article>
          </section>
        )}
      </aside>

      {/* MUHID QR Modal */}
      {showQrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col items-center gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <h2 id="qr-modal-title" className="font-headline text-title-lg text-light-on-surface">
                Digital Health Card
              </h2>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Close QR modal"
                className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col items-center gap-gutter-sm w-full">
              <MuhidQrSvg muhid={activePatient.muhid} size={144} />
              <span className="font-mono text-mono-md text-light-primary tabular-nums">
                {activePatient.muhid}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant text-center">
                Scan at reception or clinic. Access still requires your explicit approval.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Record-Level Consent Modal */}
      {showShareModal && selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setShowShareModal(false)}
        >
          <form
            onSubmit={handleGrantSpecific}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="share-modal-title" className="font-headline text-title-lg text-light-on-surface">
                Grant Record-Level Access
              </h2>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="Close share modal"
                className="w-8 h-8 rounded-sm border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-mono text-mono-sm text-light-primary">{selectedRecord.id}</span>
              <p className="font-title text-title-md text-light-on-surface">
                {selectedRecord.title}
              </p>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Authorized Clinician / Hospital
              </span>
              <select
                value={shareRecipient}
                onChange={(e) => setShareRecipient(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
              >
                <option>Dr. Meera Nair · Fortis Memorial Hospital</option>
                <option>Dr. Vikram Sethi · Manipal Hospital</option>
                <option>Dr. Arvind Kulkarni · St. John&apos;s Medical Center</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Access Expiry</span>
              <select
                value={shareExpiry}
                onChange={(e) => setShareExpiry(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
              >
                <option>24h window (04 Dec 2026)</option>
                <option>7d window (10 Dec 2026)</option>
              </select>
            </label>

            {shareConfirmed && (
              <div className="p-gutter-sm rounded-sm bg-success-container text-on-success-container font-body text-body-sm">
                Record-level grant activated and logged to Consent &amp; Privacy audit history.
              </div>
            )}

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Approve Grant
              </button>
            </div>
          </form>
        </div>
      )}

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </PortalShell>
  );
}
