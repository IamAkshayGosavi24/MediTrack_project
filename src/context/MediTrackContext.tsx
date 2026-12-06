import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ApiSession, loadApiSession, meditrackApi, saveApiSession } from '../api/meditrackApi';
import {
  AppRoute,
  Appointment,
  AuditEvent,
  ConsentGrant,
  ConsentRequest,
  DoctorRosterItem,
  EmergencySOS,
  HospitalTenant,
  MedicalRecord,
  MedicalReport,
  MediTrackState,
  PatientProfile,
  PortalRole,
  Prescription,
  PrescriptionMedicine,
  RecordCategory,
} from '../types/meditrack';

const STORAGE_KEY = 'meditrack_state_v1';

function formatTimestampNow(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const sec = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
}

function formatDisplayDate(isoDate?: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const date = isoDate ? new Date(isoDate + 'T00:00:00') : new Date();
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} ${now.getFullYear()}`;
  }
  return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

const INITIAL_STATE: MediTrackState = {
  activeRoute: 'auth',
  activeRole: 'patient',
  activePatientMuhid: 'MT-2026-048192',
  patients: [
    {
      id: 'pat-1',
      muhid: 'MT-2026-048192',
      name: 'Aarav Sharma',
      initials: 'AS',
      ageGender: '34M',
      dob: '1992-05-14',
      bloodGroup: 'O+ Positive',
      allergies: ['Penicillin', 'Sulfa Drugs'],
      chronicConditions: 'Mild Intermittent Asthma (Budesonide inhaler)',
      emergencyContact: 'Priya Sharma (Spouse) · +91 98450 22190',
      email: 'aarav.sharma@example.in',
      abhaLinked: true,
    },
  ],
  records: [
    {
      id: 'REC-2026-8841',
      patientMuhid: 'MT-2026-048192',
      category: 'lab',
      icon: 'science',
      title: 'CBC & Lipid Panel',
      dateDisplay: '24 Nov 2026',
      isoDate: '2026-11-24',
      hospital: 'Apollo Diagnostics, Bengaluru',
      tenantId: 'TENANT-BLR-009',
      doctor: 'Dr. Kavita Rao (Pathology)',
      doctorLine: 'Apollo Diagnostics, Bengaluru · Dr. Kavita Rao',
      verificationStatus: 'Provider Verified',
      summary:
        'Hemoglobin 14.2 g/dL, WBC 6,400 /uL, Platelets 245,000 /uL. Total Cholesterol 178 mg/dL, LDL 102 mg/dL. All hematology and lipid markers within normal reference intervals.',
      fileName: 'CBC_Lipid_Nov2026.pdf',
      scanStatus: 'Encrypted S3 · Clean',
    },
    {
      id: 'RX-2026-3109',
      patientMuhid: 'MT-2026-048192',
      category: 'prescription',
      icon: 'prescriptions',
      title: 'Respiratory Maintenance Rx',
      dateDisplay: '12 Nov 2026',
      isoDate: '2026-11-12',
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      doctor: 'Dr. Arvind Kulkarni (Pulmonology)',
      doctorLine: "Dr. Arvind Kulkarni · St. John's Medical Center",
      verificationStatus: 'Provider Verified',
      summary:
        'Budesonide/Formoterol 200mcg inhaler: 1 puff twice daily for 30 days. Montelukast 10mg once at night. Follow-up spirometry scheduled in 6 weeks.',
      fileName: 'Prescription_RX3109.pdf',
      scanStatus: 'Encrypted S3 · Clean',
      prescriptionId: 'RX-2026-3109',
    },
    {
      id: 'REC-2026-7920',
      patientMuhid: 'MT-2026-048192',
      category: 'consultation',
      icon: 'stethoscope',
      title: 'Pulmonology Consultation',
      dateDisplay: '12 Nov 2026',
      isoDate: '2026-11-12',
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      doctor: 'Dr. Arvind Kulkarni (Pulmonology)',
      doctorLine: "Dr. Arvind Kulkarni · St. John's Medical Center",
      verificationStatus: 'Provider Verified',
      summary:
        'Mild intermittent asthma well-controlled. SpO2 98% on room air, clear bilateral breath sounds. Trigger avoidance counseling reinforced.',
      fileName: 'Consult_Note_Nov2026.pdf',
      scanStatus: 'Encrypted S3 · Clean',
    },
    {
      id: 'RPT-2026-4412',
      patientMuhid: 'MT-2026-048192',
      category: 'lab',
      icon: 'radiology',
      title: 'Chest X-Ray PA View',
      dateDisplay: '03 Oct 2026',
      isoDate: '2026-10-03',
      hospital: 'Metro Imaging Centre',
      tenantId: 'PATIENT-SELF',
      doctor: 'Uploaded by Patient (Malware Scanned)',
      doctorLine: 'Metro Imaging Centre · Malware Scanned',
      verificationStatus: 'Patient Uploaded',
      summary:
        'Clear lung fields, normal cardiothoracic ratio, no pleural effusion or acute consolidation noted.',
      fileName: 'Chest_XRay_Oct2026.pdf',
      scanStatus: 'Encrypted S3 · Clean',
    },
    {
      id: 'REC-2026-5503',
      patientMuhid: 'MT-2026-048192',
      category: 'discharge',
      icon: 'clinical_notes',
      title: 'Acute Bronchitis Discharge',
      dateDisplay: '19 Aug 2026',
      isoDate: '2026-08-19',
      hospital: 'Manipal Hospital, Old Airport Road',
      tenantId: 'TENANT-BLR-003',
      doctor: 'Dr. R. Subramanian (Internal Medicine)',
      doctorLine: 'Manipal Hospital · 2-day inpatient stay',
      verificationStatus: 'Provider Verified',
      summary:
        'Admitted for 48 hours of nebulization and supportive hydration. Discharged afebrile with oral mucolytics and 7-day rest advisory.',
      fileName: 'Discharge_Aug2026.pdf',
      scanStatus: 'Encrypted S3 · Clean',
    },
  ],
  reports: [
    {
      id: 'RPT-2026-8841',
      patientMuhid: 'MT-2026-048192',
      fileName: 'CBC_Lipid_Nov2026.pdf',
      category: 'Laboratory Result',
      facility: 'Apollo Diagnostics',
      dateDisplay: '24 Nov 2026',
      verificationStatus: 'Provider Verified',
      scanStatus: 'Encrypted S3 · Clean',
      fileSize: '412 KB',
      summary:
        'Complete Blood Count & Fasting Lipid Profile. Hemoglobin 14.2 g/dL, LDL 102 mg/dL. Signed by Dr. Kavita Rao.',
      linkedRecordId: 'REC-2026-8841',
    },
    {
      id: 'RPT-2026-4412',
      patientMuhid: 'MT-2026-048192',
      fileName: 'Chest_XRay_Oct2026.pdf',
      category: 'Imaging / Radiology',
      facility: 'Metro Imaging Centre',
      dateDisplay: '03 Oct 2026',
      verificationStatus: 'Patient Uploaded',
      scanStatus: 'Encrypted S3 · Clean',
      fileSize: '1.8 MB',
      summary:
        'PA view chest radiograph uploaded by patient. Malware scan passed via S3 quarantine worker.',
      linkedRecordId: 'RPT-2026-4412',
    },
    {
      id: 'RPT-2026-5503',
      patientMuhid: 'MT-2026-048192',
      fileName: 'Discharge_Aug2026.pdf',
      category: 'Discharge Summary',
      facility: 'Manipal Hospital',
      dateDisplay: '19 Aug 2026',
      verificationStatus: 'Provider Verified',
      scanStatus: 'Encrypted S3 · Clean',
      fileSize: '680 KB',
      summary:
        '2-day inpatient stay discharge summary for acute bronchitis. Signed by Dr. R. Subramanian.',
      linkedRecordId: 'REC-2026-5503',
    },
    {
      id: 'RPT-2026-2104',
      patientMuhid: 'MT-2026-048192',
      fileName: 'Spirometry_Baseline_Jun2026.pdf',
      category: 'Laboratory Result',
      facility: 'PulmoCare Diagnostics',
      dateDisplay: '14 Jun 2026',
      verificationStatus: 'Patient Uploaded',
      scanStatus: 'Encrypted S3 · Clean',
      fileSize: '520 KB',
      summary:
        'Pre- and post-bronchodilator spirometry study showing mild reversible airway obstruction.',
      linkedRecordId: 'REC-2026-7920',
    },
  ],
  prescriptions: [
    {
      id: 'RX-2026-3109',
      patientMuhid: 'MT-2026-048192',
      title: 'Respiratory Maintenance Rx',
      status: 'Active',
      version: 2,
      doctorName: 'Dr. Arvind Kulkarni',
      doctorSpecialty: 'Pulmonology',
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      issuedDate: '12 Nov 2026',
      followUpDate: '24 Dec 2026',
      diagnosis: 'Mild Intermittent Asthma — Maintenance',
      clinicalNotes: '1 puff twice daily. Rinse mouth after inhalation. Avoid cold air triggers.',
      medicines: [
        {
          name: 'Budesonide / Formoterol',
          dosage: '200 mcg',
          frequency: '1 puff twice daily',
          duration: '30 days',
          instructions: 'Rinse mouth after inhalation',
        },
        {
          name: 'Montelukast Sodium',
          dosage: '10 mg',
          frequency: 'Once at bedtime',
          duration: '30 days',
          instructions: 'Take after evening meal',
        },
      ],
      versionHistory: [
        {
          version: 1,
          updatedAt: '12 Nov 2026 14:20',
          updatedBy: 'Dr. Arvind Kulkarni',
          note: 'Initial inhaler therapy issued.',
        },
        {
          version: 2,
          updatedAt: '12 Nov 2026 14:35',
          updatedBy: 'Dr. Arvind Kulkarni',
          note: 'Added Montelukast Sodium 10 mg nocturnal support.',
        },
      ],
    },
    {
      id: 'RX-2026-1940',
      patientMuhid: 'MT-2026-048192',
      title: 'Acute Bronchitis Course',
      status: 'Completed',
      version: 1,
      doctorName: 'Dr. R. Subramanian',
      doctorSpecialty: 'Internal Medicine',
      hospital: 'Manipal Hospital',
      tenantId: 'TENANT-BLR-003',
      issuedDate: '19 Aug 2026',
      followUpDate: '28 Aug 2026',
      diagnosis: 'Acute Viral Bronchitis',
      clinicalNotes: 'Completed 7-day supportive course with hydration and mucolytics.',
      medicines: [
        {
          name: 'Ambroxol Hydrochloride',
          dosage: '30 mg',
          frequency: 'Twice daily',
          duration: '7 days',
          instructions: 'Take after meals with warm water',
        },
      ],
      versionHistory: [
        {
          version: 1,
          updatedAt: '19 Aug 2026 11:10',
          updatedBy: 'Dr. R. Subramanian',
          note: 'Discharge prescription issued.',
        },
      ],
    },
  ],
  consentRequests: [
    {
      id: 'CREQ-01',
      patientMuhid: 'MT-2026-048192',
      doctorName: 'Dr. Meera Nair',
      specialty: 'Cardiology',
      hospital: 'Fortis Memorial Hospital',
      tenantId: 'TENANT-BLR-021',
      windowLabel: '24h window',
      scopeLabel: 'Lab Reports & Active Prescriptions',
      allowedCategories: ['lab', 'prescription'],
      status: 'Pending',
    },
    {
      id: 'CREQ-02',
      patientMuhid: 'MT-2026-048192',
      doctorName: 'Dr. Vikram Sethi',
      specialty: 'Orthopedics',
      hospital: 'Manipal Hospital',
      tenantId: 'TENANT-BLR-003',
      windowLabel: '7d window',
      scopeLabel: 'Imaging Reports Only',
      allowedCategories: ['lab'],
      status: 'Pending',
    },
  ],
  consentGrants: [
    {
      id: 'GRANT-01',
      patientMuhid: 'MT-2026-048192',
      recipientLabel: "Dr. Arvind Kulkarni · St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      scopeLabel: 'Pulmonology Consults, Lab Reports & Prescriptions',
      allowedCategories: ['consultation', 'lab', 'prescription', 'discharge'],
      expiryDisplay: '12 Dec 2026',
      status: 'Active',
    },
    {
      id: 'GRANT-02',
      patientMuhid: 'MT-2026-048192',
      recipientLabel: 'Apollo Diagnostics · Bengaluru',
      tenantId: 'TENANT-BLR-009',
      scopeLabel: 'Lab Report Contribution Only',
      allowedCategories: ['lab'],
      expiryDisplay: '24 Nov 2026',
      status: 'Expired',
    },
  ],
  appointments: [
    {
      id: 'APT-2026-401',
      patientMuhid: 'MT-2026-048192',
      doctorName: 'Dr. Meera Nair',
      specialty: 'Cardiology',
      hospital: 'Fortis Memorial Hospital',
      tenantId: 'TENANT-BLR-021',
      dateDisplay: '08 Dec 2026, 10:30',
      status: 'Confirmed',
    },
    {
      id: 'APT-2026-312',
      patientMuhid: 'MT-2026-048192',
      doctorName: 'Dr. Arvind Kulkarni',
      specialty: 'Pulmonology',
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      dateDisplay: '12 Nov 2026, 14:15',
      status: 'Completed',
      prescriptionId: 'RX-2026-3109',
    },
  ],
  sosEvents: [
    {
      id: 'SOS-2026-091',
      patientMuhid: 'MT-2026-048192',
      patientName: 'Aarav Sharma',
      bloodGroup: 'O+',
      allergies: ['Penicillin', 'Sulfa Drugs'],
      activeConditions: 'Mild Intermittent Asthma (Budesonide inhaler)',
      emergencyContact: 'Priya Sharma (Spouse) · +91 98450 22190',
      receivingHospital: "St. John's Medical Center — Emergency Dept",
      tenantId: 'TENANT-BLR-014',
      dispatchedAt: '2026-12-03 00:05:11',
      status: 'Active',
    },
  ],
  doctors: [
    {
      id: 'DOC-01',
      name: 'Dr. Arvind Kulkarni',
      registrationNumber: 'KMC-48291',
      department: 'Pulmonology',
      hospitalName: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      status: 'Active',
    },
    {
      id: 'DOC-02',
      name: 'Dr. Priya Menon',
      registrationNumber: 'KMC-51904',
      department: 'Emergency Medicine',
      hospitalName: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      status: 'Active',
    },
    {
      id: 'DOC-03',
      name: 'Dr. Sneha Deshmukh',
      registrationNumber: 'MMC-88312',
      department: 'Cardiology',
      hospitalName: 'Fortis Memorial Hospital',
      tenantId: 'TENANT-BLR-021',
      status: 'Pending',
    },
  ],
  hospitals: [
    {
      id: 'HOSP-01',
      tenantId: 'TENANT-BLR-014',
      name: "St. John's Medical Center",
      city: 'Bengaluru',
      accreditation: 'NABH Accredited',
      status: 'Active',
      verifiedRecordsCount: 1840,
    },
    {
      id: 'HOSP-02',
      tenantId: 'TENANT-BLR-029',
      name: 'Narayana Health City',
      city: 'Bengaluru',
      accreditation: 'NABH Accreditation Verified',
      status: 'Pending',
      verifiedRecordsCount: 0,
    },
  ],
  auditEvents: [
    {
      id: 'AUD-101',
      timestamp: '2026-12-03 00:14:22',
      event: 'ConsentGranted',
      actorTenant: 'MT-2026-048192 → TENANT-BLR-014',
      outcome: 'Allowed',
    },
    {
      id: 'AUD-102',
      timestamp: '2026-12-03 00:09:05',
      event: 'CrossTenantDenied',
      actorTenant: 'Unverified Token → TENANT-MUM-008',
      outcome: 'Blocked',
    },
  ],
};

interface MediTrackContextValue {
  state: MediTrackState;
  activePatient: PatientProfile;
  pendingConsentCount: number;
  navigate: (route: AppRoute, role?: PortalRole) => void;
  setActivePatientMuhid: (muhid: string) => void;
  registerDemoPatient: (input: {
    name: string;
    dob: string;
    bloodGroup: string;
    allergies: string;
    chronicConditions: string;
    emergencyContact: string;
    email: string;
    abhaLinked: boolean;
  }) => { ok: boolean; muhid?: string; error?: string };
  approveConsentRequest: (requestId: string) => void;
  declineConsentRequest: (requestId: string) => void;
  revokeConsentGrant: (grantId: string) => void;
  revokeAllActiveGrants: () => void;
  grantRecordSpecificAccess: (input: {
    recipientLabel: string;
    tenantId: string;
    scopeLabel: string;
    allowedCategories: RecordCategory[];
    expiryDisplay: string;
    recordId?: string;
  }) => void;
  requestPatientConsent: (input: {
    patientMuhid: string;
    doctorName: string;
    specialty: string;
    hospital: string;
    tenantId: string;
    windowLabel: string;
    scopeLabel: string;
    allowedCategories: RecordCategory[];
  }) => { ok: boolean; message: string };
  uploadMedicalReport: (input: {
    fileName: string;
    fileSize: string;
    category: MedicalReport['category'];
    facility: string;
    notes?: string;
  }) => void;
  bookAppointment: (input: {
    specialty: string;
    doctorOption: string;
    date: string;
    slot: string;
  }) => Promise<void>;
  cancelAppointment: (appointmentId: string) => Promise<void>;
  triggerEmergencySOS: (receivingHospital: string) => EmergencySOS;
  acknowledgeSOS: (sosId: string) => void;
  finalizePrescription: (input: {
    patientMuhid: string;
    diagnosis: string;
    followUpDate: string;
    medicines: PrescriptionMedicine[];
    clinicalNotes: string;
  }) => Prescription;
  inviteDoctor: (input: { name: string; registrationNumber: string; department: string }) => void;
  setHospitalStatus: (hospitalId: string, status: HospitalTenant['status']) => void;
  setDoctorStatus: (doctorId: string, status: DoctorRosterItem['status']) => void;
  getDoctorConsentForPatient: (patientMuhid: string, tenantId?: string) => ConsentGrant | undefined;
  resetDemoData: () => void;
  apiSession: ApiSession | null;
  setApiSessionAndSync: (session: ApiSession | null, patientProfile?: PatientProfile | null) => Promise<void>;
}

const MediTrackContext = createContext<MediTrackContextValue | null>(null);

export function MediTrackProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MediTrackState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MediTrackState;
        if (parsed && Array.isArray(parsed.patients) && Array.isArray(parsed.records)) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage corruption and use initial state
    }
    return INITIAL_STATE;
  });

  const [apiSession, setApiSession] = useState<ApiSession | null>(() => loadApiSession());

  const hydrateFromBackend = async (session: ApiSession, patientProfile?: PatientProfile | null) => {
    try {
      if (session.role === 'patient') {
        const [meRes, recRes, rptRes, rxRes, conRes, aptRes] = await Promise.all([
          patientProfile
            ? Promise.resolve({ success: true, data: { patient: patientProfile } })
            : meditrackApi.getPatientMe(session.accessToken),
          meditrackApi.listRecords(session.accessToken),
          meditrackApi.listReports(session.accessToken),
          meditrackApi.listPrescriptions(session.accessToken),
          meditrackApi.listConsents(session.accessToken),
          meditrackApi.listAppointments(session.accessToken),
        ]);
        setState((prev) => ({
          ...prev,
          activePatientMuhid: meRes.data?.patient.muhid ?? prev.activePatientMuhid,
          patients: meRes.data?.patient
            ? [
                meRes.data.patient,
                ...prev.patients.filter((p) => p.muhid !== meRes.data!.patient.muhid),
              ]
            : prev.patients,
          records: recRes.success && recRes.data ? recRes.data.records : prev.records,
          reports: rptRes.success && rptRes.data ? rptRes.data.reports : prev.reports,
          prescriptions: rxRes.success && rxRes.data ? rxRes.data.prescriptions : prev.prescriptions,
          consentRequests:
            conRes.success && conRes.data ? conRes.data.requests : prev.consentRequests,
          consentGrants: conRes.success && conRes.data ? conRes.data.grants : prev.consentGrants,
          appointments:
            aptRes.success && aptRes.data ? aptRes.data.appointments : prev.appointments,
        }));
      } else if (session.role === 'hospital') {
        const hospRes = await meditrackApi.getHospitalOverview(session.accessToken);
        if (hospRes.success && hospRes.data) {
          setState((prev) => ({
            ...prev,
            hospitals: [
              hospRes.data!.hospital,
              ...prev.hospitals.filter((h) => h.id !== hospRes.data!.hospital.id),
            ],
            doctors: [
              ...hospRes.data!.doctors,
              ...prev.doctors.filter((d) => d.tenantId !== hospRes.data!.hospital.tenantId),
            ],
            sosEvents: [
              ...hospRes.data!.sosEvents,
              ...prev.sosEvents.filter((s) => s.tenantId !== hospRes.data!.hospital.tenantId),
            ],
          }));
        }
      } else if (session.role === 'admin') {
        const admRes = await meditrackApi.getAdminOverview(session.accessToken);
        if (admRes.success && admRes.data) {
          setState((prev) => ({
            ...prev,
            hospitals: admRes.data!.hospitals,
            doctors: admRes.data!.doctors,
            auditEvents: admRes.data!.auditEvents,
          }));
        }
      }
    } catch {
      // Keep local state if backend is offline
    }
  };

  const setApiSessionAndSync = async (
    session: ApiSession | null,
    patientProfile?: PatientProfile | null
  ) => {
    setApiSession(session);
    saveApiSession(session);
    if (session) {
      await hydrateFromBackend(session, patientProfile);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const activePatient = useMemo(() => {
    return (
      state.patients.find((p) => p.muhid === state.activePatientMuhid) ?? state.patients[0]
    );
  }, [state.patients, state.activePatientMuhid]);

  const pendingConsentCount = useMemo(
    () =>
      state.consentRequests.filter(
        (r) => r.patientMuhid === activePatient.muhid && r.status === 'Pending'
      ).length,
    [state.consentRequests, activePatient.muhid]
  );

  const navigate = (route: AppRoute, role?: PortalRole) => {
    setState((prev) => {
      let inferredRole: PortalRole = role ?? prev.activeRole;
      if (!role) {
        if (route.startsWith('patient-')) inferredRole = 'patient';
        else if (route.startsWith('doctor-')) inferredRole = 'doctor';
        else if (route.startsWith('hospital-')) inferredRole = 'hospital';
        else if (route.startsWith('admin-')) inferredRole = 'admin';
      }
      return { ...prev, activeRoute: route, activeRole: inferredRole };
    });
  };

  const setActivePatientMuhid = (muhid: string) => {
    setState((prev) => ({ ...prev, activePatientMuhid: muhid }));
  };

  const registerDemoPatient: MediTrackContextValue['registerDemoPatient'] = (input) => {
    const name = input.name.trim();
    const email = input.email.trim();
    const normalizedEmail = email.toLowerCase();
    const duplicate = state.patients.find(
      (patient) =>
        patient.email.toLowerCase() === normalizedEmail ||
        (patient.name.toLowerCase() === name.toLowerCase() && patient.dob === input.dob)
    );

    if (duplicate) {
      return {
        ok: false,
        error: `This browser already has a matching demo identity (${duplicate.muhid}).`,
      };
    }

    const year = new Date().getFullYear();
    let muhid = '';
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const digits = String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
      const candidate = `MT-${year}-${digits}`;
      if (!state.patients.some((patient) => patient.muhid === candidate)) {
        muhid = candidate;
        break;
      }
    }

    if (!muhid) {
      return { ok: false, error: 'Could not allocate a demo MUHID. Please try again.' };
    }

    const initials =
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || 'MT';
    const birthYear = Number(input.dob.slice(0, 4));
    const age = Math.max(1, year - (Number.isNaN(birthYear) ? year - 1 : birthYear));
    const newPatient: PatientProfile = {
      id: `demo-pat-${crypto.randomUUID()}`,
      muhid,
      name,
      initials,
      ageGender: `${age}U`,
      dob: input.dob,
      bloodGroup: input.bloodGroup,
      allergies: input.allergies
        .split(',')
        .map((allergy) => allergy.trim())
        .filter(Boolean),
      chronicConditions: input.chronicConditions.trim() || 'None Reported',
      emergencyContact: input.emergencyContact.trim() || 'Not specified',
      email,
      abhaLinked: input.abhaLinked,
    };
    const audit: AuditEvent = {
      id: `AUD-${crypto.randomUUID()}`,
      timestamp: formatTimestampNow(),
      event: 'PatientRegistered',
      actorTenant: `${muhid} → Local Demo`,
      outcome: 'Allowed',
    };

    const nextState = {
      ...state,
      patients: [newPatient, ...state.patients],
      activePatientMuhid: muhid,
      auditEvents: [audit, ...state.auditEvents],
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? `Could not save the demo identity in this browser. ${error.message}`
            : 'Could not save the demo identity in this browser.',
      };
    }

    setState(() => nextState);

    return { ok: true, muhid };
  };

  const approveConsentRequest = (requestId: string) => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.approveConsentRequest(apiSession.accessToken, requestId);
    }
    setState((prev) => {
      const target = prev.consentRequests.find((r) => r.id === requestId);
      if (!target || target.status !== 'Pending') return prev;

      const updatedRequests = prev.consentRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'Approved' as const } : r
      );

      const newGrant: ConsentGrant = {
        id: `GRANT-${Date.now()}`,
        patientMuhid: target.patientMuhid,
        recipientLabel: `${target.doctorName} · ${target.hospital}`,
        tenantId: target.tenantId,
        scopeLabel: target.scopeLabel,
        allowedCategories: target.allowedCategories,
        expiryDisplay: target.windowLabel === '24h window' ? '04 Dec 2026' : '10 Dec 2026',
        status: 'Active',
      };

      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: 'ConsentGranted',
        actorTenant: `${target.patientMuhid} → ${target.tenantId}`,
        outcome: 'Allowed',
      };

      return {
        ...prev,
        consentRequests: updatedRequests,
        consentGrants: [newGrant, ...prev.consentGrants],
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const declineConsentRequest = (requestId: string) => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.declineConsentRequest(apiSession.accessToken, requestId);
    }
    setState((prev) => {
      const target = prev.consentRequests.find((r) => r.id === requestId);
      if (!target || target.status !== 'Pending') return prev;

      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: 'ConsentDeclined',
        actorTenant: `${target.patientMuhid} → ${target.tenantId}`,
        outcome: 'Blocked',
      };

      return {
        ...prev,
        consentRequests: prev.consentRequests.map((r) =>
          r.id === requestId ? { ...r, status: 'Declined' as const } : r
        ),
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const revokeConsentGrant = (grantId: string) => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.revokeConsentGrant(apiSession.accessToken, grantId);
    }
    setState((prev) => {
      const target = prev.consentGrants.find((g) => g.id === grantId);
      if (!target || target.status !== 'Active') return prev;

      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: 'ConsentRevoked',
        actorTenant: `${target.patientMuhid} → ${target.tenantId}`,
        outcome: 'Logged',
      };

      return {
        ...prev,
        consentGrants: prev.consentGrants.map((g) =>
          g.id === grantId ? { ...g, status: 'Revoked' as const } : g
        ),
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const revokeAllActiveGrants = () => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.revokeAllGrants(apiSession.accessToken);
    }
    setState((prev) => {
      const activeCount = prev.consentGrants.filter(
        (g) => g.patientMuhid === prev.activePatientMuhid && g.status === 'Active'
      ).length;
      if (activeCount === 0) return prev;

      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: 'ConsentRevokedAll',
        actorTenant: `${prev.activePatientMuhid} → All Tenants (${activeCount})`,
        outcome: 'Logged',
      };

      return {
        ...prev,
        consentGrants: prev.consentGrants.map((g) =>
          g.patientMuhid === prev.activePatientMuhid && g.status === 'Active'
            ? { ...g, status: 'Revoked' as const }
            : g
        ),
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const grantRecordSpecificAccess: MediTrackContextValue['grantRecordSpecificAccess'] = (
    input
  ) => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.grantSpecificAccess(apiSession.accessToken, input);
    }
    setState((prev) => {
      const newGrant: ConsentGrant = {
        id: `GRANT-${Date.now()}`,
        patientMuhid: prev.activePatientMuhid,
        recipientLabel: input.recipientLabel,
        tenantId: input.tenantId,
        scopeLabel: input.scopeLabel,
        allowedCategories: input.allowedCategories,
        expiryDisplay: input.expiryDisplay,
        status: 'Active',
        recordId: input.recordId,
      };
      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: 'ConsentGranted',
        actorTenant: `${prev.activePatientMuhid} → ${input.tenantId}`,
        outcome: 'Allowed',
      };
      return {
        ...prev,
        consentGrants: [newGrant, ...prev.consentGrants],
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const requestPatientConsent: MediTrackContextValue['requestPatientConsent'] = (input) => {
    if (apiSession?.role === 'doctor') {
      void meditrackApi.requestPatientConsent(apiSession.accessToken, {
        patientMuhid: input.patientMuhid,
        windowLabel: input.windowLabel,
        scopeLabel: input.scopeLabel,
        allowedCategories: input.allowedCategories,
      });
    }
    const patientExists = state.patients.some(
      (p) => p.muhid.toUpperCase() === input.patientMuhid.trim().toUpperCase()
    );
    if (!patientExists) {
      setState((prev) => ({
        ...prev,
        auditEvents: [
          {
            id: `AUD-${Date.now()}`,
            timestamp: formatTimestampNow(),
            event: 'MuhidLookupFailed',
            actorTenant: `${input.patientMuhid} → ${input.tenantId}`,
            outcome: 'Blocked',
          },
          ...prev.auditEvents,
        ],
      }));
      return {
        ok: false,
        message: `No patient found with MUHID ${input.patientMuhid}.`,
      };
    }

    const normalizedMuhid =
      state.patients.find(
        (p) => p.muhid.toUpperCase() === input.patientMuhid.trim().toUpperCase()
      )?.muhid ?? input.patientMuhid;

    const existingPending = state.consentRequests.find(
      (r) =>
        r.patientMuhid === normalizedMuhid &&
        r.tenantId === input.tenantId &&
        r.status === 'Pending'
    );

    if (existingPending) {
      return {
        ok: true,
        message: `Consent request already pending patient approval in ${normalizedMuhid}'s portal.`,
      };
    }

    const req: ConsentRequest = {
      id: `CREQ-${Date.now()}`,
      patientMuhid: normalizedMuhid,
      doctorName: input.doctorName,
      specialty: input.specialty,
      hospital: input.hospital,
      tenantId: input.tenantId,
      windowLabel: input.windowLabel,
      scopeLabel: input.scopeLabel,
      allowedCategories: input.allowedCategories,
      status: 'Pending',
    };

    const audit: AuditEvent = {
      id: `AUD-${Date.now()}`,
      timestamp: formatTimestampNow(),
      event: 'ConsentRequested',
      actorTenant: `${normalizedMuhid} ← ${input.tenantId}`,
      outcome: 'Logged',
    };

    setState((prev) => ({
      ...prev,
      consentRequests: [req, ...prev.consentRequests],
      auditEvents: [audit, ...prev.auditEvents],
    }));

    return {
      ok: true,
      message: `Consent request sent to ${normalizedMuhid}. Patient must approve in Consent & Privacy before records unlock.`,
    };
  };

  const uploadMedicalReport: MediTrackContextValue['uploadMedicalReport'] = (input) => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.uploadReport(apiSession.accessToken, input);
    }
    const idSuffix = String(Math.floor(1000 + Math.random() * 8999));
    const reportId = `RPT-2026-${idSuffix}`;
    const recordId = `RPT-2026-${idSuffix}`;
    const dateDisplay = formatDisplayDate();
    const todayIso = new Date().toISOString().slice(0, 10);

    const catMap: Record<MedicalReport['category'], RecordCategory> = {
      'Laboratory Result': 'lab',
      'Imaging / Radiology': 'lab',
      'Discharge Summary': 'discharge',
      'Vaccination Record': 'consultation',
    };

    const iconMap: Record<MedicalReport['category'], string> = {
      'Laboratory Result': 'science',
      'Imaging / Radiology': 'radiology',
      'Discharge Summary': 'clinical_notes',
      'Vaccination Record': 'vaccines',
    };

    const newReport: MedicalReport = {
      id: reportId,
      patientMuhid: state.activePatientMuhid,
      fileName: input.fileName,
      category: input.category,
      facility: input.facility || 'External Diagnostic Centre',
      dateDisplay,
      verificationStatus: 'Patient Uploaded',
      scanStatus: 'Encrypted S3 · Clean',
      fileSize: input.fileSize || '640 KB',
      summary:
        input.notes?.trim() ||
        `Patient-uploaded ${input.category.toLowerCase()} from ${input.facility || 'External Facility'}. Malware scan passed in S3 quarantine.`,
      linkedRecordId: recordId,
    };

    const titleBase = input.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

    const newRecord: MedicalRecord = {
      id: recordId,
      patientMuhid: state.activePatientMuhid,
      category: catMap[input.category],
      icon: iconMap[input.category],
      title: titleBase || input.category,
      dateDisplay,
      isoDate: todayIso,
      hospital: input.facility || 'External Diagnostic Centre',
      tenantId: 'PATIENT-SELF',
      doctor: 'Uploaded by Patient (Malware Scanned)',
      doctorLine: `${input.facility || 'External Diagnostic Centre'} · Malware Scanned`,
      verificationStatus: 'Patient Uploaded',
      summary: newReport.summary,
      fileName: input.fileName,
      scanStatus: 'Encrypted S3 · Clean',
    };

    const auditUpload: AuditEvent = {
      id: `AUD-${Date.now()}-1`,
      timestamp: formatTimestampNow(),
      event: 'ReportVerified',
      actorTenant: `${state.activePatientMuhid} · S3 Quarantine Clean`,
      outcome: 'Allowed',
    };

    setState((prev) => ({
      ...prev,
      reports: [newReport, ...prev.reports],
      records: [newRecord, ...prev.records],
      auditEvents: [auditUpload, ...prev.auditEvents],
    }));
  };

  const bookAppointment: MediTrackContextValue['bookAppointment'] = async (input) => {
    if (apiSession?.role !== 'patient') {
      throw new Error('Sign in to a registered patient account to save appointments.');
    }

    const response = await meditrackApi.bookAppointment(apiSession.accessToken, input);
    if (!response.success || !response.data) {
      throw new Error(response.message ?? 'Appointment could not be saved.');
    }

    const appointment = response.data.appointment;

    const audit: AuditEvent = {
      id: `AUD-${Date.now()}`,
      timestamp: formatTimestampNow(),
      event: 'AppointmentConfirmed',
      actorTenant: `${appointment.patientMuhid} → ${appointment.tenantId}`,
      outcome: 'Allowed',
    };

    setState((prev) => ({
      ...prev,
      appointments: [
        appointment,
        ...prev.appointments.filter((existing) => existing.id !== appointment.id),
      ],
      auditEvents: [audit, ...prev.auditEvents],
    }));
  };

  const cancelAppointment = async (appointmentId: string) => {
    if (apiSession?.role !== 'patient') {
      throw new Error('Sign in to a registered patient account to update appointments.');
    }
    const response = await meditrackApi.cancelAppointment(apiSession.accessToken, appointmentId);
    if (!response.success || !response.data) {
      throw new Error(response.message ?? 'Appointment could not be cancelled.');
    }
    const updatedAppointment = response.data.appointment;

    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId ? updatedAppointment : a
      ),
    }));
  };

  const triggerEmergencySOS: MediTrackContextValue['triggerEmergencySOS'] = (
    receivingHospital
  ) => {
    if (apiSession?.role === 'patient') {
      void meditrackApi.dispatchSos(apiSession.accessToken, receivingHospital);
    }
    const tenantId = receivingHospital.includes("St. John")
      ? 'TENANT-BLR-014'
      : receivingHospital.includes('Manipal')
        ? 'TENANT-BLR-003'
        : 'TENANT-BLR-021';

    const sos: EmergencySOS = {
      id: `SOS-2026-${Math.floor(100 + Math.random() * 899)}`,
      patientMuhid: activePatient.muhid,
      patientName: activePatient.name,
      bloodGroup: activePatient.bloodGroup.replace(' Positive', '+').replace(' Negative', '-'),
      allergies: activePatient.allergies,
      activeConditions: activePatient.chronicConditions,
      emergencyContact: activePatient.emergencyContact,
      receivingHospital,
      tenantId,
      dispatchedAt: formatTimestampNow(),
      status: 'Active',
    };

    const audit: AuditEvent = {
      id: `AUD-${Date.now()}`,
      timestamp: formatTimestampNow(),
      event: 'EmergencyRequested',
      actorTenant: `${activePatient.muhid} → ${tenantId} (${sos.id})`,
      outcome: 'Logged',
    };

    setState((prev) => ({
      ...prev,
      sosEvents: [sos, ...prev.sosEvents],
      auditEvents: [audit, ...prev.auditEvents],
    }));

    return sos;
  };

  const acknowledgeSOS = (sosId: string) => {
    if (apiSession?.role === 'hospital') {
      void meditrackApi.acknowledgeSos(apiSession.accessToken, sosId);
    }
    setState((prev) => {
      const target = prev.sosEvents.find((s) => s.id === sosId);
      if (!target || target.status === 'Acknowledged') return prev;
      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: 'EmergencyAcknowledged',
        actorTenant: `${target.tenantId} · ${target.id}`,
        outcome: 'Logged',
      };
      return {
        ...prev,
        sosEvents: prev.sosEvents.map((s) =>
          s.id === sosId ? { ...s, status: 'Acknowledged' as const } : s
        ),
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const finalizePrescription: MediTrackContextValue['finalizePrescription'] = (input) => {
    if (apiSession?.role === 'doctor') {
      void meditrackApi.finalizePrescription(apiSession.accessToken, input);
    }
    const rxId = `RX-2026-${Math.floor(3110 + Math.random() * 6800)}`;
    const recId = `REC-2026-${Math.floor(8900 + Math.random() * 1000)}`;
    const dateDisplay = formatDisplayDate();
    const isoDate = new Date().toISOString().slice(0, 10);
    const followUpDisplay = formatDisplayDate(input.followUpDate);
    const medSummary = input.medicines
      .map((m) => `${m.name} ${m.dosage}: ${m.frequency} for ${m.duration}`)
      .join('. ');

    const newRx: Prescription = {
      id: rxId,
      patientMuhid: input.patientMuhid,
      title: input.diagnosis.split('—')[0].trim() || 'Clinical Prescription',
      status: 'Active',
      version: 1,
      doctorName: 'Dr. Arvind Kulkarni',
      doctorSpecialty: 'Pulmonology',
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      issuedDate: dateDisplay,
      followUpDate: followUpDisplay,
      diagnosis: input.diagnosis,
      clinicalNotes: input.clinicalNotes,
      medicines: input.medicines,
      versionHistory: [
        {
          version: 1,
          updatedAt: formatTimestampNow().slice(0, 16),
          updatedBy: 'Dr. Arvind Kulkarni',
          note: 'Finalized and published to patient timeline.',
        },
      ],
    };

    const newRecord: MedicalRecord = {
      id: rxId,
      patientMuhid: input.patientMuhid,
      category: 'prescription',
      icon: 'prescriptions',
      title: newRx.title,
      dateDisplay,
      isoDate,
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      doctor: 'Dr. Arvind Kulkarni (Pulmonology)',
      doctorLine: "Dr. Arvind Kulkarni · St. John's Medical Center",
      verificationStatus: 'Provider Verified',
      summary: `${input.diagnosis}. ${medSummary}. ${input.clinicalNotes}`,
      fileName: `Prescription_${rxId.replace(/-/g, '')}.pdf`,
      scanStatus: 'Encrypted S3 · Clean',
      prescriptionId: rxId,
    };

    const consultRecord: MedicalRecord = {
      id: recId,
      patientMuhid: input.patientMuhid,
      category: 'consultation',
      icon: 'stethoscope',
      title: `Consultation · ${newRx.title}`,
      dateDisplay,
      isoDate,
      hospital: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      doctor: 'Dr. Arvind Kulkarni (Pulmonology)',
      doctorLine: "Dr. Arvind Kulkarni · St. John's Medical Center",
      verificationStatus: 'Provider Verified',
      summary: `Diagnosis: ${input.diagnosis}. ${input.clinicalNotes} Follow-up scheduled ${followUpDisplay}.`,
      fileName: `Consult_${recId.replace(/-/g, '')}.pdf`,
      scanStatus: 'Encrypted S3 · Clean',
    };

    const audit: AuditEvent = {
      id: `AUD-${Date.now()}`,
      timestamp: formatTimestampNow(),
      event: 'PrescriptionCreated',
      actorTenant: `TENANT-BLR-014 → ${input.patientMuhid} (${rxId})`,
      outcome: 'Allowed',
    };

    setState((prev) => ({
      ...prev,
      prescriptions: [newRx, ...prev.prescriptions],
      records: [newRecord, consultRecord, ...prev.records],
      hospitals: prev.hospitals.map((h) =>
        h.tenantId === 'TENANT-BLR-014'
          ? { ...h, verifiedRecordsCount: h.verifiedRecordsCount + 2 }
          : h
      ),
      auditEvents: [audit, ...prev.auditEvents],
    }));

    return newRx;
  };

  const inviteDoctor: MediTrackContextValue['inviteDoctor'] = (input) => {
    if (apiSession?.role === 'hospital') {
      void meditrackApi.inviteDoctor(apiSession.accessToken, input);
    }
    const newDoc: DoctorRosterItem = {
      id: `DOC-${Date.now()}`,
      name: input.name,
      registrationNumber: input.registrationNumber,
      department: input.department,
      hospitalName: "St. John's Medical Center",
      tenantId: 'TENANT-BLR-014',
      status: 'Pending',
    };

    const audit: AuditEvent = {
      id: `AUD-${Date.now()}`,
      timestamp: formatTimestampNow(),
      event: 'DoctorInvited',
      actorTenant: `TENANT-BLR-014 · ${input.registrationNumber}`,
      outcome: 'Logged',
    };

    setState((prev) => ({
      ...prev,
      doctors: [newDoc, ...prev.doctors],
      auditEvents: [audit, ...prev.auditEvents],
    }));
  };

  const setHospitalStatus = (hospitalId: string, status: HospitalTenant['status']) => {
    if (apiSession?.role === 'admin') {
      void meditrackApi.setHospitalStatus(apiSession.accessToken, hospitalId, status);
    }
    setState((prev) => {
      const target = prev.hospitals.find((h) => h.id === hospitalId);
      if (!target) return prev;
      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: status === 'Active' ? 'TenantActivated' : 'TenantSuspended',
        actorTenant: `Platform SecOps → ${target.tenantId}`,
        outcome: status === 'Active' ? 'Allowed' : 'Blocked',
      };
      return {
        ...prev,
        hospitals: prev.hospitals.map((h) => (h.id === hospitalId ? { ...h, status } : h)),
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const setDoctorStatus = (doctorId: string, status: DoctorRosterItem['status']) => {
    if (apiSession?.role === 'admin') {
      void meditrackApi.setDoctorStatus(apiSession.accessToken, doctorId, status);
    }
    setState((prev) => {
      const target = prev.doctors.find((d) => d.id === doctorId);
      if (!target) return prev;
      const audit: AuditEvent = {
        id: `AUD-${Date.now()}`,
        timestamp: formatTimestampNow(),
        event: status === 'Active' ? 'DoctorVerified' : 'DoctorRejected',
        actorTenant: `Platform SecOps → ${target.registrationNumber}`,
        outcome: status === 'Active' ? 'Allowed' : 'Blocked',
      };
      return {
        ...prev,
        doctors: prev.doctors.map((d) => (d.id === doctorId ? { ...d, status } : d)),
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const getDoctorConsentForPatient = (
    patientMuhid: string,
    tenantId = 'TENANT-BLR-014'
  ): ConsentGrant | undefined => {
    return state.consentGrants.find(
      (g) =>
        g.patientMuhid.toUpperCase() === patientMuhid.trim().toUpperCase() &&
        g.tenantId === tenantId &&
        g.status === 'Active'
    );
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  };

  const value: MediTrackContextValue = {
    state,
    activePatient,
    pendingConsentCount,
    navigate,
    setActivePatientMuhid,
    registerDemoPatient,
    approveConsentRequest,
    declineConsentRequest,
    revokeConsentGrant,
    revokeAllActiveGrants,
    grantRecordSpecificAccess,
    requestPatientConsent,
    uploadMedicalReport,
    bookAppointment,
    cancelAppointment,
    triggerEmergencySOS,
    acknowledgeSOS,
    finalizePrescription,
    inviteDoctor,
    setHospitalStatus,
    setDoctorStatus,
    getDoctorConsentForPatient,
    resetDemoData,
    apiSession,
    setApiSessionAndSync,
  };

  return <MediTrackContext.Provider value={value}>{children}</MediTrackContext.Provider>;
}

export function useMediTrack() {
  const ctx = useContext(MediTrackContext);
  if (!ctx) throw new Error('useMediTrack must be used within MediTrackProvider');
  return ctx;
}
