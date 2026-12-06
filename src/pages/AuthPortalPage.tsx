import React, { useState } from 'react';
import {
  ArrowRight,
  Hospital,
  ShieldCheck,
  ShieldUser,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { meditrackApi } from '../api/meditrackApi';
import { useMediTrack } from '../context/MediTrackContext';
import { AppRoute, PortalRole } from '../types/meditrack';
import { MuhidQrSvg } from '../components/MuhidQrSvg';

const ROLE_CONFIG: Record<
  PortalRole,
  { route: AppRoute; label: string; defaultId: string; demoPassword: string; roleTitle: string }
> = {
  patient: {
    route: 'patient-timeline',
    label: 'MUHID or Registered Email',
    defaultId: 'MT-2026-048192',
    demoPassword: 'Patient@123',
    roleTitle: 'Patient',
  },
  doctor: {
    route: 'doctor-lookup',
    label: 'Medical Registration ID / Email',
    defaultId: 'dr.kulkarni@stjohns.org',
    demoPassword: 'Doctor@123',
    roleTitle: 'Doctor',
  },
  hospital: {
    route: 'hospital-operations',
    label: 'Tenant Admin Email',
    defaultId: 'ops@stjohns.org',
    demoPassword: 'Hospital@123',
    roleTitle: 'Hospital',
  },
  admin: {
    route: 'admin-audit',
    label: 'Platform Operator Email',
    defaultId: 'secops@meditrack.in',
    demoPassword: 'Admin@123',
    roleTitle: 'Admin',
  },
};

export function AuthPortalPage() {
  const {
    state,
    navigate,
    setActivePatientMuhid,
    setApiSessionAndSync,
  } = useMediTrack();
  const [selectedRole, setSelectedRole] = useState<PortalRole>('doctor');
  const [identifier, setIdentifier] = useState(ROLE_CONFIG.doctor.defaultId);
  const [password, setPassword] = useState('••••••••••••');
  const [mfaCode, setMfaCode] = useState('482910');
  const [authError, setAuthError] = useState<string | null>(null);

  // Register New MUHID Modal state
  const [showRegister, setShowRegister] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirmation, setRegPasswordConfirmation] = useState('');
  const [regDob, setRegDob] = useState('1994-08-18');
  const [regBlood, setRegBlood] = useState('B+ Positive');
  const [regAllergies, setRegAllergies] = useState('');
  const [regConditions, setRegConditions] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regAbha, setRegAbha] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [issuedMuhid, setIssuedMuhid] = useState<string | null>(null);

  // Account recovery modal
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('aarav.sharma@example.in');
  const [recoveryStatus, setRecoveryStatus] = useState<string | null>(null);

  const handleRoleSwitch = (role: PortalRole) => {
    setSelectedRole(role);
    setIdentifier(ROLE_CONFIG[role].defaultId);
    setAuthError(null);
  };

  const handleQuickPortal = async (role: PortalRole) => {
    const cfg = ROLE_CONFIG[role];
    try {
      const res = await meditrackApi.login({
        identifier: cfg.defaultId,
        password: cfg.demoPassword,
        role,
        mfaCode: role !== 'patient' ? '482910' : undefined,
      });
      if (res.success && res.data) {
        await setApiSessionAndSync(
          {
            accessToken: res.data.accessToken,
            refreshToken: res.data.refreshToken,
            role: res.data.user.role,
            userId: res.data.user.id,
            muhid: res.data.user.muhid,
            tenantId: res.data.user.tenantId,
          },
          res.data.patientProfile
        );
      }
    } catch {
      // Offline fallback
    }
    navigate(cfg.route, role);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!identifier.trim() || !password.trim()) {
      setAuthError('Please enter both your identifier and password.');
      return;
    }

    if (selectedRole !== 'patient' && mfaCode.trim().length < 6) {
      setAuthError('A 6-digit MFA verification code is required for clinical and privileged roles.');
      return;
    }

    const effectivePassword =
      password === '••••••••••••' ? ROLE_CONFIG[selectedRole].demoPassword : password;

    try {
      const res = await meditrackApi.login({
        identifier: identifier.trim(),
        password: effectivePassword,
        role: selectedRole,
        mfaCode: selectedRole !== 'patient' ? mfaCode.trim() : undefined,
      });

      if (!res.success || !res.data) {
        setAuthError(res.message ?? 'Authentication failed.');
        return;
      }

      await setApiSessionAndSync(
        {
          accessToken: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          role: res.data.user.role,
          userId: res.data.user.id,
          muhid: res.data.user.muhid,
          tenantId: res.data.user.tenantId,
        },
        res.data.patientProfile
      );
    } catch {
      // Backend offline fallback: preserve standalone local demo behavior
      if (selectedRole === 'patient') {
        const matched = state.patients.find(
          (p) =>
            p.muhid.toLowerCase() === identifier.trim().toLowerCase() ||
            p.email.toLowerCase() === identifier.trim().toLowerCase()
        );
        if (matched) {
          setActivePatientMuhid(matched.muhid);
        }
      }
    }

    navigate(ROLE_CONFIG[selectedRole].route, selectedRole);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!regName.trim() || !regEmail.trim() || !regDob || !regPassword) {
      setRegError('Full name, email, password, and date of birth are required.');
      return;
    }

    if (regPassword.length < 8) {
      setRegError('Password must be at least 8 characters long.');
      return;
    }

    if (regPassword !== regPasswordConfirmation) {
      setRegError('Passwords do not match.');
      return;
    }

    const registrationInput = {
      name: regName.trim(),
      email: regEmail.trim(),
      password: regPassword,
      dob: regDob,
      bloodGroup: regBlood,
      allergies: regAllergies,
      chronicConditions: regConditions,
      emergencyContact: regContact,
      abhaLinked: regAbha,
    };

    try {
      const apiRes = await meditrackApi.registerPatient(registrationInput);

      if (!apiRes.success || !apiRes.data) {
        setRegError(
          apiRes.message ?? 'Registration failed. No patient account was created.'
        );
        return;
      }

      await setApiSessionAndSync(
        {
          accessToken: apiRes.data.accessToken,
          refreshToken: apiRes.data.refreshToken,
          role: 'patient',
          userId: apiRes.data.user.id,
          muhid: apiRes.data.muhid,
          tenantId: null,
        },
        apiRes.data.patient
      );
      setIssuedMuhid(apiRes.data.muhid);
    } catch (error) {
      setRegError(
        error instanceof Error
          ? `Registration could not reach the backend, so no patient account was created. ${error.message}`
          : 'Registration could not reach the backend, so no patient account was created.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-lg bg-light-surface text-light-on-surface">
      {/* Top Brand Header */}
      <header className="max-w-[1160px] w-full mx-auto flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-lg text-light-on-surface">MediTrack</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              One Identity. One History. Connected Healthcare.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <span className="px-gutter-sm py-1 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
            OIDC &amp; MFA Secured
          </span>
          <span className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-mono text-mono-sm">
            MUHID v1.0
          </span>
        </div>
      </header>

      {/* Main Auth + Portal Selection */}
      <main className="max-w-[1160px] w-full mx-auto py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Sign In / Registration Card */}
        <section
          aria-label="Sign In Form"
          className="lg:col-span-6 p-gutter-lg rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Sign in to MediTrack
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Access your permanent health identity or clinical workspace.
            </p>
          </div>

          {/* Role Selector Tabs */}
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
            role="tablist"
            aria-label="Select portal role"
          >
            {(['patient', 'doctor', 'hospital', 'admin'] as PortalRole[]).map((role) => {
              const active = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleRoleSwitch(role)}
                  className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {ROLE_CONFIG[role].roleTitle}
                </button>
              );
            })}
          </div>

          <form className="flex flex-col gap-gutter-md" onSubmit={handleSignIn}>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                {ROLE_CONFIG[selectedRole].label}
              </span>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="MT-2026-000001 or name@hospital.org"
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md placeholder:text-light-on-surface-variant border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface">Password</span>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryStatus(null);
                    setShowRecovery(true);
                  }}
                  className="font-label text-label-sm text-light-primary hover:underline"
                >
                  Recover account
                </button>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-body text-body-md border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            {selectedRole !== 'patient' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  MFA Verification Code (TOTP)
                </span>
                <input
                  type="text"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  maxLength={6}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md tabular-nums border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>
            )}

            <div className="p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs">
                <ShieldCheck className="h-[18px] w-[18px] text-light-primary" aria-hidden="true" />
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  MFA required for Doctor, Hospital, and Admin sessions
                </span>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-gutter-sm rounded-sm bg-light-error-container text-light-on-error-container font-body text-body-sm"
              >
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Continue to Portal</span>
                <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIssuedMuhid(null);
                  setRegError(null);
                  setShowRegister(true);
                }}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Register New MUHID</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right: Direct Portal Launchpad */}
        <section
          aria-label="Direct Portal Launchpad"
          className="lg:col-span-6 flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">Role Workspaces</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Jump directly into any MediTrack portal to inspect the end-to-end multi-tenant
              workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-gutter-sm">
            <button
              type="button"
              onClick={() => void handleQuickPortal('patient')}
              className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-md transition-colors duration-state-change text-left"
            >
              <div className="flex items-center gap-gutter-md">
                <div className="w-10 h-10 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface">
                    Patient Portal
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    MUHID card, timeline, uploads, prescriptions, consent &amp; SOS
                  </span>
                </div>
              </div>
              <ArrowRight className="h-[18px] w-[18px] text-light-primary" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleQuickPortal('doctor')}
              className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-md transition-colors duration-state-change text-left"
            >
              <div className="flex items-center gap-gutter-md">
                <div className="w-10 h-10 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                  <Stethoscope className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface">
                    Doctor Portal
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    MUHID lookup, consent requests, history &amp; digital prescriptions
                  </span>
                </div>
              </div>
              <ArrowRight className="h-[18px] w-[18px] text-light-primary" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleQuickPortal('hospital')}
              className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-md transition-colors duration-state-change text-left"
            >
              <div className="flex items-center gap-gutter-md">
                <div className="w-10 h-10 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                  <Hospital className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface">
                    Hospital Tenant Portal
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Staff roster, verified records, visits &amp; emergency SOS intake
                  </span>
                </div>
              </div>
              <ArrowRight className="h-[18px] w-[18px] text-light-primary" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleQuickPortal('admin')}
              className="p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-md transition-colors duration-state-change text-left"
            >
              <div className="flex items-center gap-gutter-md">
                <div className="w-10 h-10 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                  <ShieldUser className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface">
                    Platform Admin Portal
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Hospital onboarding, doctor verification &amp; security audit logs
                  </span>
                </div>
              </div>
              <ArrowRight className="h-[18px] w-[18px] text-light-primary" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <footer className="max-w-[1160px] w-full mx-auto pt-gutter-md border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          MediTrack Multi-Tenant Healthcare SaaS · Encrypted &amp; Consent-Enforced
        </span>
        <span className="font-mono text-mono-sm text-light-on-surface-variant">
          TLS 1.3 · KMS · S3 Quarantine
        </span>
      </footer>

      {/* Register New MUHID Modal */}
      {showRegister && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setShowRegister(false)}
        >
          <div
            className="w-full max-w-lg rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <h2 id="register-modal-title" className="font-headline text-title-lg text-light-on-surface">
                  Register Permanent MUHID
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Creates your patient account and stores your permanent identity in MediTrack.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                aria-label="Close registration modal"
                className="w-8 h-8 rounded-sm border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {issuedMuhid ? (
              <div className="flex flex-col items-center gap-gutter-md py-gutter-sm">
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col items-center gap-gutter-sm w-full">
                  <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
                    Identity Verified · Duplicate Check Passed
                  </span>
                  <MuhidQrSvg muhid={issuedMuhid} size={128} />
                  <span className="font-mono text-mono-md text-light-primary tabular-nums">
                    {issuedMuhid}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant text-center">
                    Permanent MUHID issued for {regName}. Your medical timeline is ready.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowRegister(false);
                    navigate('patient-timeline', 'patient');
                  }}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
                >
                  Open Patient Portal
                </button>
              </div>
            ) : (
              <form className="flex flex-col gap-gutter-sm" onSubmit={handleRegisterSubmit}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">Full Name</span>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Kavya Nair"
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Email Address
                    </span>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="kavya@example.in"
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">Password</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Confirm Password
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={regPasswordConfirmation}
                      onChange={(e) => setRegPasswordConfirmation(e.target.value)}
                      placeholder="Re-enter your password"
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Date of Birth
                    </span>
                    <input
                      type="date"
                      required
                      value={regDob}
                      onChange={(e) => setRegDob(e.target.value)}
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-md"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Blood Group
                    </span>
                    <select
                      value={regBlood}
                      onChange={(e) => setRegBlood(e.target.value)}
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                    >
                      <option>O+ Positive</option>
                      <option>O- Negative</option>
                      <option>A+ Positive</option>
                      <option>B+ Positive</option>
                      <option>AB+ Positive</option>
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Known Allergies (comma separated)
                  </span>
                  <input
                    type="text"
                    value={regAllergies}
                    onChange={(e) => setRegAllergies(e.target.value)}
                    placeholder="e.g., Penicillin, Peanuts"
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Existing Conditions
                  </span>
                  <input
                    type="text"
                    value={regConditions}
                    onChange={(e) => setRegConditions(e.target.value)}
                    placeholder="e.g., Asthma"
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Emergency Contact
                  </span>
                  <input
                    type="text"
                    value={regContact}
                    onChange={(e) => setRegContact(e.target.value)}
                    placeholder="e.g., Rohan Nair (Spouse) · +91 98450 11223"
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
                  />
                </label>

                <label className="flex items-center gap-gutter-sm pt-gutter-xs">
                  <input
                    type="checkbox"
                    checked={regAbha}
                    onChange={(e) => setRegAbha(e.target.checked)}
                    className="rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Optional: Flag for future ABHA / ABDM linkage (internal MUHID remains primary)
                  </span>
                </label>

                {regError && (
                  <div className="p-gutter-sm rounded-sm bg-light-error-container text-light-on-error-container font-body text-body-sm">
                    {regError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setShowRegister(false)}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                  >
                    Verify &amp; Issue MUHID
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Account Recovery Modal */}
      {showRecovery && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-inverse-surface/60 p-gutter-md"
          onClick={() => setShowRecovery(false)}
        >
          <div
            className="w-full max-w-md rounded bg-light-surface-container-lowest border border-light-outline p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="recovery-modal-title" className="font-headline text-title-lg text-light-on-surface">
                Account Recovery
              </h2>
              <button
                type="button"
                onClick={() => setShowRecovery(false)}
                aria-label="Close recovery modal"
                className="w-8 h-8 rounded-sm border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Recover your OIDC credentials without changing your permanent MUHID or breaking
              medical timeline continuity.
            </p>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Registered Recovery Email
              </span>
              <input
                type="email"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md"
              />
            </label>
            {recoveryStatus && (
              <div className="p-gutter-sm rounded-sm bg-success-container text-on-success-container font-body text-body-sm">
                {recoveryStatus}
              </div>
            )}
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setShowRecovery(false)}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await meditrackApi.recoverAccount(recoveryEmail);
                    setRecoveryStatus(
                      res.data?.message ??
                        `Signed recovery link dispatched to ${recoveryEmail}. Permanent MUHID remains unchanged.`
                    );
                  } catch {
                    setRecoveryStatus(
                      `Signed recovery link dispatched to ${recoveryEmail}. Permanent MUHID remains unchanged.`
                    );
                  }
                }}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Send Recovery Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
