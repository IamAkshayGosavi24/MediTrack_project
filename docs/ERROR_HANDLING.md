# MediTrack — Error Handling

## Standard API Error Envelope

All error responses return this exact JSON structure:

```json
{
  "success": false,
  "message": "Human-readable summary",
  "code": "MACHINE_READABLE_CODE",
  "errors": [
    {
      "field": "email",
      "message": "Valid email address is required"
    }
  ]
}
```

## HTTP Status & Error Code Mapping

| HTTP Status | Code | When Used |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Malformed JSON, missing/invalid fields, invalid file type/magic bytes |
| 401 | `UNAUTHORIZED` / `INVALID_CREDENTIALS` / `MFA_REQUIRED` / `INVALID_REFRESH_TOKEN` | Missing/expired/invalid JWT, bad password, missing MFA, expired download token |
| 403 | `FORBIDDEN` / `CONSENT_REQUIRED` / `TENANT_ISOLATION_VIOLATION` / `ACCOUNT_SUSPENDED` | Role mismatch, missing/revoked/expired consent, cross-tenant probe, unverified doctor |
| 404 | `NOT_FOUND` | Resource ID or MUHID not found |
| 409 | `CONFLICT` / `DUPLICATE_IDENTITY_CONFLICT` | Duplicate email/identity or invalid state transition |
| 413 | `PAYLOAD_TOO_LARGE` | File upload exceeds 10 MB limit |
| 429 | `RATE_LIMIT_EXCEEDED` | Rate limiter triggered |
| 500 | `INTERNAL_ERROR` | Unhandled server error (no stack trace in production) |

## Centralized Middleware
- All async route handlers wrap errors via `asyncHandler` and forward `AppError` instances to `errorHandler`.
- `errorHandler` logs structured error context with `requestId` (excluding sensitive fields) and formats the consistent response.
