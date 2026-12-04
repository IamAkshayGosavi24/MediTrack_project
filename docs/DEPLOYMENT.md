# MediTrack — Deployment & Environment

## Environment Variables (`.env.example`)
- `PORT`: Backend HTTP port (default `4000`)
- `NODE_ENV`: `development | test | production`
- `CORS_ORIGIN`: Allowed frontend origin (default `http://localhost:3000`)
- `MONGODB_URI`: MongoDB connection string (required in production; keep it secret)
- `MONGODB_DB`: MongoDB database name (default `meditrack`)
- `MONGODB_TEST_URI`: Optional separate replica-set URI for backend integration tests
- `SEED_DEMO_DATA`: Set to `true` only for a development database to insert demo fixtures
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
Provide a local MongoDB connection in `.env`, or set `MONGODB_URI` to your Atlas
connection string. Atlas credentials belong in the ignored `.env` file locally
and in the hosting provider's secret environment settings in production.

## Seeded Demo Credentials (Development Only)
- **Patient**: `MT-2026-048192` or `aarav.sharma@example.in` / `Patient@123`
- **Doctor**: `dr.kulkarni@stjohns.org` / `Doctor@123` / MFA: `482910` (or valid TOTP)
- **Hospital Admin**: `ops@stjohns.org` / `Hospital@123` / MFA: `482910`
- **Platform Admin**: `secops@meditrack.in` / `Admin@123` / MFA: `482910`

## Health & Observability
- `GET /api/v1/health`: Returns service status, DB connectivity, and worker heartbeat.
- Structured JSON logs include `timestamp`, `requestId`, `method`, `path`, `status`, `durationMs`, `userId`, `tenantId`, `role` (never PII/clinical summaries/tokens).

## Production Notes
- Set `MONGODB_URI` and `MONGODB_DB` in the hosting provider's environment settings.
- Use an Atlas deployment that supports transactions; the backend uses MongoDB sessions for multi-document operations.
- Set strong random `JWT_ACCESS_SECRET` and `ENCRYPTION_KEY` via Secrets Manager.
- Run behind TLS 1.3 + WAF + ALB (ECS Fargate / Docker container).
- Use persistent encrypted storage for uploaded report files; MongoDB stores their metadata only.
