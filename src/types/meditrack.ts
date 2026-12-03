export type PortalRole = 'patient' | 'doctor' | 'hospital' | 'admin';

export type AppRoute =
  | 'auth'
  | 'patient-timeline'
  | 'patient-reports'
  | 'patient-prescriptions'
  | 'patient-consent'
  | 'patient-appointments'
  | 'patient-sos'
  | 'doctor-lookup'
  | 'doctor-prescriptions'
  | 'hospital-operations'
  | 'admin-audit';

export type RecordCategory = 'consultation' | 'lab' | 'prescription' | 'discharge';

export type VerificationStatus = 'Provider Verified' | 'Patient Uploaded' | 'Quarantine Scanning';

export interface PatientProfile {
  id: string;
  muhid: string;
  name: string;
  initials: string;
  ageGender: string;
  dob: string;
  bloodGroup: string;
  allergies: string[];
  chronicConditions: string;
  emergencyContact: string;
  email: string;
  abhaLinked: boolean;
}

export interface MedicalRecord {
  id: string;
  patientMuhid: string;
  category: RecordCategory;
  icon: string;
  title: string;
  dateDisplay: string;
  isoDate: string;
  hospital: string;
  tenantId: string;
  doctor: string;
  doctorLine: string;
  verificationStatus: VerificationStatus;
  summary: string;
  fileName: string;
  scanStatus: string;
  prescriptionId?: string;
}

export interface MedicalReport {
  id: string;
  patientMuhid: string;
  fileName: string;
  category: 'Laboratory Result' | 'Imaging / Radiology' | 'Discharge Summary' | 'Vaccination Record';
  facility: string;
  dateDisplay: string;
  verificationStatus: VerificationStatus;
  scanStatus: string;
  fileSize: string;
  summary: string;
  linkedRecordId: string;
}

export interface PrescriptionMedicine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface PrescriptionVersionEntry {
  version: number;
  updatedAt: string;
  updatedBy: string;
  note: string;
}

export interface Prescription {
  id: string;
  patientMuhid: string;
  title: string;
  status: 'Active' | 'Completed';
  version: number;
  doctorName: string;
  doctorSpecialty: string;
  hospital: string;
  tenantId: string;
  issuedDate: string;
  followUpDate: string;
  diagnosis: string;
  clinicalNotes: string;
  medicines: PrescriptionMedicine[];
  versionHistory: PrescriptionVersionEntry[];
}

export interface ConsentRequest {
  id: string;
  patientMuhid: string;
  doctorName: string;
  specialty: string;
  hospital: string;
  tenantId: string;
  windowLabel: string;
  scopeLabel: string;
  allowedCategories: RecordCategory[];
  status: 'Pending' | 'Approved' | 'Declined';
}

export interface ConsentGrant {
  id: string;
  patientMuhid: string;
  recipientLabel: string;
  tenantId: string;
  scopeLabel: string;
  allowedCategories: RecordCategory[];
  expiryDisplay: string;
  status: 'Active' | 'Expired' | 'Revoked';
  recordId?: string;
}

export interface Appointment {
  id: string;
  patientMuhid: string;
  doctorName: string;
  specialty: string;
  hospital: string;
  tenantId: string;
  dateDisplay: string;
  status: 'Confirmed' | 'Completed' | 'Cancelled';
  prescriptionId?: string;
}

export interface EmergencySOS {
  id: string;
  patientMuhid: string;
  patientName: string;
  bloodGroup: string;
  allergies: string[];
  activeConditions: string;
  emergencyContact: string;
  receivingHospital: string;
  tenantId: string;
  dispatchedAt: string;
  status: 'Active' | 'Acknowledged';
}

export interface DoctorRosterItem {
  id: string;
  name: string;
  registrationNumber: string;
  department: string;
  hospitalName: string;
  tenantId: string;
  status: 'Active' | 'Pending' | 'Rejected';
}

export interface HospitalTenant {
  id: string;
  tenantId: string;
  name: string;
  city: string;
  accreditation: string;
  status: 'Active' | 'Pending' | 'Suspended';
  verifiedRecordsCount: number;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  event: string;
  actorTenant: string;
  outcome: 'Allowed' | 'Blocked' | 'Logged';
}

export interface MediTrackState {
  activeRoute: AppRoute;
  activeRole: PortalRole;
  activePatientMuhid: string;
  patients: PatientProfile[];
  records: MedicalRecord[];
  reports: MedicalReport[];
  prescriptions: Prescription[];
  consentRequests: ConsentRequest[];
  consentGrants: ConsentGrant[];
  appointments: Appointment[];
  sosEvents: EmergencySOS[];
  doctors: DoctorRosterItem[];
  hospitals: HospitalTenant[];
  auditEvents: AuditEvent[];
}
