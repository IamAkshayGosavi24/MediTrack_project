import React from 'react';
import { useMediTrack } from '../context/MediTrackContext';
import { AppRoute, PortalRole } from '../types/meditrack';

interface NavItem {
  route: AppRoute;
  label: string;
  icon: string;
  badge?: number;
  danger?: boolean;
}

export function PortalShell({
  portal,
  children,
}: {
  portal: PortalRole;
  children: React.ReactNode;
}) {
  const { state, activePatient, pendingConsentCount, navigate } = useMediTrack();

  const portalMeta: Record<
    PortalRole,
    { title: string; subtitle: string; icon: string; nav: NavItem[] }
  > = {
    patient: {
      title: 'MediTrack',
      subtitle: 'Patient Portal',
      icon: 'medical_information',
      nav: [
        { route: 'patient-timeline', label: 'Health Timeline', icon: 'timeline' },
        { route: 'patient-reports', label: 'Medical Reports', icon: 'folder_open' },
        { route: 'patient-prescriptions', label: 'Prescriptions', icon: 'prescriptions' },
        {
          route: 'patient-consent',
          label: 'Consent & Privacy',
          icon: 'verified_user',
          badge: pendingConsentCount,
        },
        { route: 'patient-appointments', label: 'Appointments', icon: 'calendar_month' },
        { route: 'patient-sos', label: 'Emergency SOS', icon: 'emergency', danger: true },
      ],
    },
    doctor: {
      title: 'MediTrack',
      subtitle: 'Doctor Portal',
      icon: 'stethoscope',
      nav: [
        { route: 'doctor-lookup', label: 'Patient Lookup', icon: 'person_search' },
        { route: 'doctor-prescriptions', label: 'Diagnosis & Rx', icon: 'edit_note' },
      ],
    },
    hospital: {
      title: 'MediTrack',
      subtitle: 'Hospital Tenant',
      icon: 'local_hospital',
      nav: [{ route: 'hospital-operations', label: 'Tenant Operations', icon: 'dashboard' }],
    },
    admin: {
      title: 'MediTrack',
      subtitle: 'Platform Admin',
      icon: 'admin_panel_settings',
      nav: [{ route: 'admin-audit', label: 'Verification & Audit', icon: 'security' }],
    },
  };

  const meta = portalMeta[portal];

  const portalSwitchers: { label: string; route: AppRoute; role: PortalRole }[] = [
    { label: 'Patient', route: 'patient-timeline', role: 'patient' },
    { label: 'Doctor', route: 'doctor-lookup', role: 'doctor' },
    { label: 'Hospital', route: 'hospital-operations', role: 'hospital' },
    { label: 'Admin', route: 'admin-audit', role: 'admin' },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Left Navigation Rail */}
      <aside className="w-full lg:w-60 shrink-0 bg-light-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col justify-between min-h-0 lg:min-h-screen">
        <div className="p-gutter-md flex flex-col gap-gutter-lg">
          {/* Brand Mark */}
          <div className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs">
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="flex items-center gap-gutter-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
            >
              <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {meta.icon}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-light-on-surface">
                  {meta.title}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {meta.subtitle}
                </span>
              </div>
            </button>

            {/* Mobile Quick Switcher */}
            <div className="flex lg:hidden items-center gap-gutter-xs">
              {portalSwitchers
                .filter((p) => p.role !== portal)
                .map((p) => (
                  <button
                    key={p.role}
                    type="button"
                    onClick={() => navigate(p.route, p.role)}
                    className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                  >
                    {p.label}
                  </button>
                ))}
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-tertiary"
              >
                Sign Out
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav
            aria-label={`${meta.subtitle} Navigation`}
            className="flex flex-row lg:flex-col gap-gutter-xs overflow-x-auto lg:overflow-x-visible"
          >
            {meta.nav.map((item) => {
              const isActive = state.activeRoute === item.route;
              if (item.danger) {
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => navigate(item.route, portal)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded-sm transition-colors duration-state-change whitespace-nowrap shrink-0 lg:mt-gutter-md text-left ${
                      isActive
                        ? 'bg-light-tertiary text-light-on-tertiary'
                        : 'text-light-tertiary hover:bg-light-tertiary-container hover:text-light-on-tertiary-container'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-[18px]"
                      style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg">{item.label}</span>
                  </button>
                );
              }

              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route, portal)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-sm rounded-sm transition-colors duration-state-change whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm">
                    <span
                      className="material-symbols-outlined text-[18px]"
                      style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      role="status"
                      aria-label={`${item.badge} pending consent requests`}
                      className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-tertiary text-light-on-tertiary tabular-nums"
                    >
                      <span className="font-label text-label-sm">{item.badge}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Identity Footer & Portal Switcher */}
        <div className="hidden lg:flex flex-col gap-gutter-sm p-gutter-md border-t border-light-outline-variant bg-light-surface-container">
          {portal === 'patient' && (
            <div className="flex items-center gap-gutter-sm">
              <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span className="font-label text-label-md">{activePatient.initials}</span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-surface truncate">
                  {activePatient.name}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {activePatient.muhid}
                </span>
              </div>
            </div>
          )}

          {portal === 'doctor' && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface">
                Dr. Arvind Kulkarni
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                St. John&apos;s Medical Center
              </span>
              <span className="font-mono text-mono-sm text-light-primary">
                KMC-48291 · Verified
              </span>
            </div>
          )}

          {portal === 'hospital' && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface">
                St. John&apos;s Medical
              </span>
              <span className="font-mono text-mono-sm text-light-primary">TENANT-BLR-014</span>
            </div>
          )}

          {portal === 'admin' && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface">
                Platform SecOps
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                No default clinical record access
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant">
            {portalSwitchers
              .filter((p) => p.role !== portal)
              .map((p) => (
                <button
                  key={p.role}
                  type="button"
                  onClick={() => navigate(p.route, p.role)}
                  className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary transition-colors duration-state-change"
                >
                  {p.label}
                </button>
              ))}
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-tertiary hover:border-light-tertiary transition-colors duration-state-change"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col lg:flex-row">{children}</div>
    </div>
  );
}
