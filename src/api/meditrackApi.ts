import {
  Appointment,
  AuditEvent,
  ConsentGrant,
  ConsentRequest,
  DoctorRosterItem,
  EmergencySOS,
  HospitalTenant,
  MedicalRecord,
  MedicalReport,
  PatientProfile,
  PortalRole,
  Prescription,
  PrescriptionMedicine,
  RecordCategory,
} from '../types/meditrack';

const SESSION_KEY = 'meditrack_api_session_v1';

export interface ApiSession {
  accessToken: string;
  refreshToken: string;
  role: PortalRole;
  userId: string;
  muhid: string | null;
  tenantId: string | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
}

export function loadApiSession(): ApiSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as ApiSession) : null;
  } catch {
    return null;
  }
}

export function saveApiSession(session: ApiSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {}
): Promise<ApiEnvelope<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    return {
      success: false,
      message: 'The backend could not be reached. Start the MediTrack backend and try again.',
      code: 'BACKEND_UNAVAILABLE',
    };
  }

  if (res.status === 204) {
    return { success: true };
  }

  const text = await res.text();
  if (!text) {
    return {
      success: false,
      message: res.status >= 500
        ? 'The backend is unavailable. Check the server and database connection.'
        : `The server returned an empty response (${res.status}).`,
      code: res.status >= 500 ? 'BACKEND_UNAVAILABLE' : 'EMPTY_RESPONSE',
    };
  }

  try {
    return JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    if (res.status >= 500) {
      return {
        success: false,
        message: 'The backend is unavailable. Check the server and database connection.',
        code: 'BACKEND_UNAVAILABLE',
      };
    }
    return {
      success: false,
      message: `The backend returned a non-JSON response (${res.status}). Check that the API server is running.`,
      code: 'INVALID_BACKEND_RESPONSE',
    };
  }
}

export const meditrackApi = {
  health: () => apiFetch<{ status: string; db: string }>('/api/v1/health'),

  login: (input: { identifier: string; password: string; role: PortalRole; mfaCode?: string }) =>
    apiFetch<{
      accessToken: string;
      refreshToken: string;
      user: { id: string; role: PortalRole; muhid: string | null; tenantId: string | null };
      patientProfile: PatientProfile | null;
    }>('/api/v1/auth/login', { method: 'POST', body: input }),

  registerPatient: (input: {
    name: string;
    email: string;
    password: string;
    dob: string;
    bloodGroup: string;
    allergies: string;
    chronicConditions: string;
    emergencyContact: string;
    abhaLinked: boolean;
  }) =>
    apiFetch<{
      muhid: string;
      patient: PatientProfile;
      accessToken: string;
      refreshToken: string;
      user: { id: string; role: PortalRole; muhid: string | null; tenantId: string | null };
    }>('/api/v1/auth/register-patient', { method: 'POST', body: input }),

  recoverAccount: (email: string) =>
    apiFetch<{ message: string; muhidPreserved: boolean }>('/api/v1/auth/recover', {
      method: 'POST',
      body: { email },
    }),

  logout: (token: string, refreshToken?: string) =>
    apiFetch('/api/v1/auth/logout', { method: 'POST', token, body: { refreshToken } }),

  getPatientMe: (token: string) =>
    apiFetch<{ patient: PatientProfile; qrPayload: string }>('/api/v1/patients/me', { token }),

  listRecords: (token: string) =>
    apiFetch<{ records: MedicalRecord[]; total: number }>('/api/v1/records', { token }),

  listReports: (token: string) =>
    apiFetch<{ reports: MedicalReport[] }>('/api/v1/reports', { token }),

  uploadReport: (
    token: string,
    body: {
      fileName: string;
      fileSize?: string;
      category: MedicalReport['category'];
      facility: string;
      notes?: string;
    }
  ) => apiFetch<{ report: MedicalReport; record: MedicalRecord }>('/api/v1/reports', { method: 'POST', token, body }),

  listPrescriptions: (token: string) =>
    apiFetch<{ prescriptions: Prescription[] }>('/api/v1/prescriptions', { token }),

  listConsents: (token: string) =>
    apiFetch<{ requests: ConsentRequest[]; grants: ConsentGrant[]; pendingCount: number }>(
      '/api/v1/consents',
      { token }
    ),

  approveConsentRequest: (token: string, requestId: string) =>
    apiFetch<{ request: ConsentRequest; grant: ConsentGrant }>(
      `/api/v1/consents/requests/${encodeURIComponent(requestId)}/approve`,
      { method: 'POST', token }
    ),

  declineConsentRequest: (token: string, requestId: string) =>
    apiFetch<{ request: ConsentRequest }>(
      `/api/v1/consents/requests/${encodeURIComponent(requestId)}/decline`,
      { method: 'POST', token }
    ),

  revokeConsentGrant: (token: string, grantId: string) =>
    apiFetch<{ grant: ConsentGrant }>(
      `/api/v1/consents/grants/${encodeURIComponent(grantId)}/revoke`,
      { method: 'POST', token }
    ),

  revokeAllGrants: (token: string) =>
    apiFetch<{ revokedCount: number }>('/api/v1/consents/grants/revoke-all', {
      method: 'POST',
      token,
    }),

  grantSpecificAccess: (
    token: string,
    body: {
      recipientLabel: string;
      tenantId: string;
      scopeLabel: string;
      allowedCategories: RecordCategory[];
      expiryDisplay: string;
      recordId?: string;
    }
  ) => apiFetch<{ grant: ConsentGrant }>('/api/v1/consents/grants', { method: 'POST', token, body }),

  requestPatientConsent: (
    token: string,
    body: {
      patientMuhid: string;
      windowLabel?: string;
      scopeLabel?: string;
      allowedCategories?: RecordCategory[];
    }
  ) =>
    apiFetch<{ request?: ConsentRequest; alreadyPending: boolean; message: string }>(
      '/api/v1/consents/requests',
      { method: 'POST', token, body }
    ),

  doctorLookupPatient: (token: string, muhid: string) =>
    apiFetch<{
      found: boolean;
      consentActive: boolean;
      grant: ConsentGrant | null;
      records: MedicalRecord[];
    }>(`/api/v1/doctor/patients/${encodeURIComponent(muhid)}`, { token }),

  finalizePrescription: (
    token: string,
    body: {
      patientMuhid: string;
      diagnosis: string;
      followUpDate: string;
      medicines: PrescriptionMedicine[];
      clinicalNotes: string;
    }
  ) =>
    apiFetch<{ prescription: Prescription; timelineRecords: MedicalRecord[] }>(
      '/api/v1/prescriptions',
      { method: 'POST', token, body }
    ),

  listAppointments: (token: string) =>
    apiFetch<{ appointments: Appointment[] }>('/api/v1/appointments', { token }),

  bookAppointment: (
    token: string,
    body: { specialty: string; doctorOption: string; date: string; slot: string }
  ) =>
    apiFetch<{ appointment: Appointment }>('/api/v1/appointments', {
      method: 'POST',
      token,
      body,
    }),

  cancelAppointment: (token: string, appointmentId: string) =>
    apiFetch<{ appointment: Appointment }>(
      `/api/v1/appointments/${encodeURIComponent(appointmentId)}/cancel`,
      { method: 'POST', token }
    ),

  dispatchSos: (token: string, receivingHospital: string) =>
    apiFetch<{ sos: EmergencySOS }>('/api/v1/sos', {
      method: 'POST',
      token,
      body: { receivingHospital },
    }),

  acknowledgeSos: (token: string, sosId: string) =>
    apiFetch<{ sos: EmergencySOS }>(
      `/api/v1/sos/${encodeURIComponent(sosId)}/acknowledge`,
      { method: 'POST', token }
    ),

  getHospitalOverview: (token: string) =>
    apiFetch<{
      hospital: HospitalTenant;
      doctors: DoctorRosterItem[];
      sosEvents: EmergencySOS[];
    }>('/api/v1/hospital/overview', { token }),

  inviteDoctor: (
    token: string,
    body: { name: string; registrationNumber: string; department: string }
  ) =>
    apiFetch<{ doctor: DoctorRosterItem }>('/api/v1/hospital/doctors/invite', {
      method: 'POST',
      token,
      body,
    }),

  getAdminOverview: (token: string) =>
    apiFetch<{
      hospitals: HospitalTenant[];
      doctors: DoctorRosterItem[];
      auditEvents: AuditEvent[];
    }>('/api/v1/admin/overview', { token }),

  setHospitalStatus: (token: string, hospitalId: string, status: HospitalTenant['status']) =>
    apiFetch<{ hospital: HospitalTenant }>(
      `/api/v1/admin/hospitals/${encodeURIComponent(hospitalId)}/status`,
      { method: 'PATCH', token, body: { status } }
    ),

  setDoctorStatus: (token: string, doctorId: string, status: DoctorRosterItem['status']) =>
    apiFetch<{ doctor: DoctorRosterItem }>(
      `/api/v1/admin/doctors/${encodeURIComponent(doctorId)}/status`,
      { method: 'PATCH', token, body: { status } }
    ),
};
