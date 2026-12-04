import {
  AppointmentStatus,
  AuditOutcome,
  ConsentGrantStatus,
  ConsentRequestStatus,
  DoctorStatus,
  HospitalStatus,
  PortalRole,
  RecordCategory,
  ReportCategory,
  SosStatus,
  VerificationStatus,
} from '../constants/domain';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: PortalRole;
  tenantId: string | null;
  muhid: string | null;
  doctorId: string | null;
  mfaEnabled: boolean;
  status: 'Active' | 'Suspended';
}

export interface UserRecord extends Omit<AuthUser, 'muhid'> {
  patientMuhid: string | null;
  passwordHash: string;
  mfaSecret: string | null;
  createdAt: string;
  updatedAt: string;
}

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
  version?: number;
}

export interface MedicalReport {
  id: string;
  patientMuhid: string;
  fileName: string;
  mimeType?: string;
  category: ReportCategory;
  facility: string;
  dateDisplay: string;
  verificationStatus: VerificationStatus;
  scanStatus: string;
  fileSize: string;
  summary: string;
  linkedRecordId: string;
}

export interface MedicalReportInternal extends MedicalReport {
  storageKey: string | null;
  encryptionIv: string | null;
  encryptionTag: string | null;
  sha256: string | null;
  deletedAt: string | null;
  createdAt: string;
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
  doctorId?: string;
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
  doctorId?: string;
  doctorName: string;
  specialty: string;
  hospital: string;
  tenantId: string;
  windowLabel: string;
  scopeLabel: string;
  allowedCategories: RecordCategory[];
  status: ConsentRequestStatus;
}

export interface ConsentGrant {
  id: string;
  patientMuhid: string;
  recipientLabel: string;
  tenantId: string;
  scopeLabel: string;
  allowedCategories: RecordCategory[];
  expiryDisplay: string;
  expiresAtIso?: string;
  status: ConsentGrantStatus;
  recordId?: string;
}

export interface Appointment {
  id: string;
  patientMuhid: string;
  doctorId?: string;
  doctorName: string;
  specialty: string;
  hospital: string;
  tenantId: string;
  dateDisplay: string;
  isoDate?: string;
  slot?: string;
  status: AppointmentStatus;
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
  status: SosStatus;
  acknowledgedBy?: string | null;
  acknowledgedAt?: string | null;
}

export interface DoctorRosterItem {
  id: string;
  name: string;
  registrationNumber: string;
  department: string;
  hospitalName: string;
  tenantId: string;
  status: DoctorStatus;
  invitationExpiresAt?: string | null;
}

export interface HospitalTenant {
  id: string;
  tenantId: string;
  name: string;
  city: string;
  accreditation: string;
  status: HospitalStatus;
  verifiedRecordsCount: number;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  event: string;
  actorTenant: string;
  outcome: AuditOutcome;
}

export interface OutboxEvent {
  id: string;
  eventType: string;
  payloadJson: string;
  status: 'pending' | 'processing' | 'processed' | 'dlq';
  attempts: number;
  lastError: string | null;
  createdAt: string;
  processedAt: string | null;
}
