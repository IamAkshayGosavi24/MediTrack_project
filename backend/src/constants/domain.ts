export const ROLES = ['patient', 'doctor', 'hospital', 'admin'] as const;
export type PortalRole = (typeof ROLES)[number];

export const RECORD_CATEGORIES = ['consultation', 'lab', 'prescription', 'discharge'] as const;
export type RecordCategory = (typeof RECORD_CATEGORIES)[number];

export const VERIFICATION_STATUSES = [
  'Provider Verified',
  'Patient Uploaded',
  'Quarantine Scanning',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const REPORT_CATEGORIES = [
  'Laboratory Result',
  'Imaging / Radiology',
  'Discharge Summary',
  'Vaccination Record',
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const HOSPITAL_STATUSES = ['Active', 'Pending', 'Suspended'] as const;
export type HospitalStatus = (typeof HOSPITAL_STATUSES)[number];

export const DOCTOR_STATUSES = ['Active', 'Pending', 'Rejected'] as const;
export type DoctorStatus = (typeof DOCTOR_STATUSES)[number];

export const CONSENT_REQUEST_STATUSES = ['Pending', 'Approved', 'Declined'] as const;
export type ConsentRequestStatus = (typeof CONSENT_REQUEST_STATUSES)[number];

export const CONSENT_GRANT_STATUSES = ['Active', 'Expired', 'Revoked'] as const;
export type ConsentGrantStatus = (typeof CONSENT_GRANT_STATUSES)[number];

export const APPOINTMENT_STATUSES = ['Confirmed', 'Completed', 'Cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const SOS_STATUSES = ['Active', 'Acknowledged'] as const;
export type SosStatus = (typeof SOS_STATUSES)[number];

export const AUDIT_OUTCOMES = ['Allowed', 'Blocked', 'Logged'] as const;
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number];

export const ALLOWED_REPORT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'] as const;
export const MAX_REPORT_SIZE_BYTES = 10 * 1024 * 1024;

export const REPORT_CATEGORY_TO_RECORD_CATEGORY: Record<ReportCategory, RecordCategory> = {
  'Laboratory Result': 'lab',
  'Imaging / Radiology': 'lab',
  'Discharge Summary': 'discharge',
  'Vaccination Record': 'consultation',
};

export const REPORT_CATEGORY_TO_ICON: Record<ReportCategory, string> = {
  'Laboratory Result': 'science',
  'Imaging / Radiology': 'radiology',
  'Discharge Summary': 'clinical_notes',
  'Vaccination Record': 'vaccines',
};

export const BLOOD_GROUPS = [
  'O+ Positive',
  'O- Negative',
  'A+ Positive',
  'A- Negative',
  'B+ Positive',
  'B- Negative',
  'AB+ Positive',
  'AB- Negative',
  'O+',
  'O-',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
] as const;
