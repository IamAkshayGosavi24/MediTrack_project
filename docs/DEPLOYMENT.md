# MediTrack — Deployment & Environment

## Environment Variables (`.env.example`)
- `PORT`: Backend HTTP port (default `4000`)
- `NODE_ENV`: `development | test | production`
- `CORS_ORIGIN`: Allowed frontend origin (default `http://localhost:3000`)
- `DB_PATH`: SQLite database file path (default `./backend/data/meditrack.db`, `:memory:` for tests)
- `STORAGE_DIR`: Encrypted file storage root (default `./backend/storage`)
- `JWT_ACCESS_SECRET`: HMAC secret for access & download tokens (required in production)
- `JWT_ACCESS_TTL_SECONDS`: Access token TTL (default `900` = 15m)
- `REFRESH_TOKEN_TTL_DAYS`: Refresh token TTL (default `7`)
- `ENCRYPTION_KEY`: 32-byte hex/base64 key for AES-256-GCM document encryption
- `MFA_TOTP_SECRET`: Optional override for MFA verification in dev/test
- `WORKER_POLL_MS`: Outbox worker interval in ms (default `1000`)

## Local Development
```bash
npm install
npm run dev:backend   # Starts Express API + outbox worker on port 4000
npm run dev           # Starts Vite frontend on port 3000 (proxies /api -> localhost:4000)
```

## Seeded Demo Credentials (Development Only)
- **Patient**: `MT-2026-048192` or `aarav.sharma@example.in` / `Patient@123`
- **Doctor**: `dr.kulkarni@stjohns.org` / `Doctor@123` / MFA: `482910` (or valid TOTP)
- **Hospital Admin**: `ops@stjohns.org` / `Hospital@123` / MFA: `482910`
- **Platform Admin**: `secops@meditrack.in` / `Admin@123` / MFA: `482910`

## Health & Observability
- `GET /api/v1/health`: Returns service status, DB connectivity, and worker heartbeat.
- Structured JSON logs include `timestamp`, `requestId`, `method`, `path`, `status`, `durationMs`, `userId`, `tenantId`, `role` (never PII/clinical summaries/tokens).

## Production Notes
- Set strong random `JWT_ACCESS_SECRET` and `ENCRYPTION_KEY` via Secrets Manager.
- Run behind TLS 1.3 + WAF + ALB (ECS Fargate / Docker container).
- Swap local SQLite/filesystem adapters for MongoDB Atlas, Redis, S3, and SQS when provisioning cloud infra.
