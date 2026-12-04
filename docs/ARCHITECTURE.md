# MediTrack — System Architecture

Derived from [MediTrack_System_Architecture_f7f20776.pdf](file:///c:/Users/Student/Downloads/untitled/public/assets/aistudio/MediTrack_System_Architecture_f7f20776.pdf).

## High-Level Topology

```text
React Portals (Patient | Doctor | Hospital | Admin)
   ↓ HTTPS / JSON (/api/v1/*)
Express API Server (Modular Monolith)
   ├── Security & Observability Middleware (Request ID, Helmet headers, CORS, Rate Limit, Error Handler)
   ├── Auth & Tenant Context Middleware (JWT verify, Active Tenant Membership check, RBAC)
   └── Validation Middleware (Schema & type validation)
          ↓
   Controllers (HTTP req/res, status codes)
          ↓
   Services (Business rules, Consent Policy Engine, ACID Transactions, Outbox emission)
          ↓
   Policy-Enforced Repositories (Mandatory patientMuhid / tenantId scoping)
          ↓
   Database (SQLite local ACID store / MongoDB Atlas domain model) + Encrypted File Vault (Quarantine -> Clean)
          ↓ (Transactional Outbox)
   Background Worker (Malware/Magic-Byte Scanner, Event Notifications, Audit Indexing)
```

## Logical Data Domains (Architecture Sec 05 & 09)

1. **Platform Domain**: `users`, `hospitals` (tenants), `memberships`, `invitations`, `sessions` (rotated refresh tokens), `security_events`
2. **Global Patient Domain**: `patients` (`MUHID`), `consent_requests`, `consent_grants`, `medical_reports`, `medical_records` (timeline entries)
3. **Tenant Clinical Domain**: `doctors`, `prescriptions`, `prescription_versions`, `appointments`, `emergency_sos`
4. **Object Storage Domain**: Private `quarantine/` and `clean/` AES-256-GCM encrypted medical documents accessed via short-lived signed download tokens
5. **Audit & Messaging Domain**: Append-only hash-chained `audit_logs` + `outbox_events`

## Core Data Flows

### 1. Doctor Cross-Hospital History Access (Fail-Closed)
```text
Doctor enters MUHID -> Auth + Verified Doctor + Active Tenant Membership check
   -> Consent Policy Engine checks active, non-expired, non-revoked ConsentGrant for (patientMuhid, doctorTenantId)
      -> Missing / Denied / Expired / Revoked: Log AuditEvent (Blocked), return 403/locked state (No clinical data disclosed)
      -> Active Grant: Query records filtered by allowedCategories and optional recordId -> Log AuditEvent (Allowed) -> Return permitted records
```

### 2. Medical Report Upload & Quarantine Scan
```text
Patient uploads PDF/JPG/PNG -> Ownership & file-type/size validation
   -> Write encrypted bytes to quarantine/ + insert report (Quarantine Scanning) + Outbox event (ReportUploaded)
   -> Async Worker verifies magic bytes & safe content -> Move encrypted file to clean/ -> Update status (Patient Uploaded / Clean) + create timeline record + AuditEvent (ReportVerified)
```

### 3. Diagnosis & Versioned Prescription
```text
Verified Doctor submits prescription -> Verify role, active tenant, active consent for patient
   -> DB Transaction: Insert Prescription (v1) + PrescriptionVersion + MedicalRecord (prescription) + MedicalRecord (consultation) + Increment Hospital verifiedRecordsCount + AuditEvent + OutboxEvent
```

### 4. Multi-Tenant Isolation Boundaries
- Hospital organizational data (`doctors` roster, `emergency_sos`, internal tenant metrics) is strictly filtered by the authenticated user's verified `tenantId`.
- Cross-hospital clinical sharing happens **only** via the Consent Policy Engine against global `patientMuhid` records.
- Platform Admin (`admin`) can manage tenant onboarding, doctor verification, and view audit logs, but is blocked from clinical record/report read endpoints.
