# MediTrack — Input Validation Rules

All untrusted inputs (`body`, `query`, `params`, file uploads) are validated on the backend before reaching services.

## Auth & Registration
- `email`: Required for registration/recovery, valid email format, max 254 chars, lowercased.
- `password`: Min 8 chars, max 128 chars on registration (seeded demo accounts documented in `DEPLOYMENT.md`).
- `role`: Enum `['patient', 'doctor', 'hospital', 'admin']`.
- `mfaCode`: Exactly 6 numeric digits when `role !== 'patient'`.
- `dob`: Valid `YYYY-MM-DD` date, not in the future.
- `bloodGroup`: Enum `['O+ Positive', 'O- Negative', 'A+ Positive', 'A- Negative', 'B+ Positive', 'B- Negative', 'AB+ Positive', 'AB- Negative', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']`.

## Clinical & Consent
- `patientMuhid`: Pattern `/^MT-\d{4}-\d{6}$/i`, normalized uppercase.
- `allowedCategories`: Non-empty array subset of `['consultation', 'lab', 'prescription', 'discharge']`.
- `diagnosis`: Non-empty string, 3–300 chars.
- `followUpDate`: Optional valid `YYYY-MM-DD`.
- `medicines`: Non-empty array (1–20 items), each with `name`, `dosage`, `frequency`, `duration` (non-empty strings, max 120 chars) and optional `instructions` (max 300 chars).

## Reports & File Upload
- `fileName`: Required, basename sanitized, extension in `['.pdf', '.jpg', '.jpeg', '.png']`, max 180 chars.
- `category`: Enum `['Laboratory Result', 'Imaging / Radiology', 'Discharge Summary', 'Vaccination Record']`.
- `facility`: String, 2–160 chars.
- `contentBase64` / binary file: Max 10 MB; verified against PDF (`%PDF`), JPEG (`FF D8 FF`), or PNG (`89 50 4E 47`) magic bytes when content is provided.

## Appointments, SOS & Admin
- `date`: Valid `YYYY-MM-DD`; `slot`: String (`HH:MM`, 5 chars).
- `receivingHospital`: Non-empty string, 3–160 chars, resolved to an `Active` participating hospital tenant.
- `registrationNumber`: Non-empty string, 4–40 chars (`^[A-Z0-9-]+$`).
- `hospital status`: Enum `['Active', 'Pending', 'Suspended']`.
- `doctor status`: Enum `['Active', 'Pending', 'Rejected']`.
