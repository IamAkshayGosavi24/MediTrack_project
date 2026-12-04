import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigin: string;
  mongoUri: string;
  mongoDb: string;
  seedDemoData: boolean;
  storageDir: string;
  jwtAccessSecret: string;
  jwtAccessTtlSeconds: number;
  refreshTokenTtlDays: number;
  encryptionKey: Buffer;
  devDemoMfaCode: string;
  workerPollMs: number;
}

function parseEncryptionKey(raw: string | undefined, nodeEnv: string): Buffer {
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw.trim())) {
    return Buffer.from(raw.trim(), 'hex');
  }
  if (raw) {
    const buf = Buffer.from(raw, 'base64');
    if (buf.length === 32) return buf;
  }
  if (nodeEnv === 'production') {
    throw new Error('ENCRYPTION_KEY must be a 32-byte hex or base64 secret in production.');
  }
  // Ephemeral deterministic dev/test key derived from process context
  return crypto.createHash('sha256').update('meditrack-local-dev-aes-key').digest();
}

export function loadConfig(overrides: Partial<Record<string, string>> = {}): AppConfig {
  const env = { ...process.env, ...overrides };
  const nodeEnvRaw = env.NODE_ENV ?? 'development';
  const nodeEnv: AppConfig['nodeEnv'] =
    nodeEnvRaw === 'production' || nodeEnvRaw === 'test' ? nodeEnvRaw : 'development';

  const jwtAccessSecret = env.JWT_ACCESS_SECRET?.trim() || '';
  if (nodeEnv === 'production' && jwtAccessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET (min 32 chars) is required in production.');
  }

  const resolvedJwtSecret =
    jwtAccessSecret || 'meditrack-dev-only-jwt-secret-change-in-production-32chars';

  const mongoUri =
    env.MONGODB_URI?.trim() ||
    (nodeEnv === 'production' ? '' : 'mongodb://127.0.0.1:27017');
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required in production.');
  }

  const storageDir =
    env.STORAGE_DIR?.trim() || path.resolve(process.cwd(), 'backend/storage');

  return {
    nodeEnv,
    port: Number(env.PORT || 4000),
    corsOrigin: env.CORS_ORIGIN?.trim() || 'http://localhost:3000',
    mongoUri,
    mongoDb: env.MONGODB_DB?.trim() || 'meditrack',
    seedDemoData: env.SEED_DEMO_DATA === 'true' || nodeEnv === 'test',
    storageDir,
    jwtAccessSecret: resolvedJwtSecret,
    jwtAccessTtlSeconds: Math.max(60, Number(env.JWT_ACCESS_TTL_SECONDS || 900)),
    refreshTokenTtlDays: Math.max(1, Number(env.REFRESH_TOKEN_TTL_DAYS || 7)),
    encryptionKey: parseEncryptionKey(env.ENCRYPTION_KEY, nodeEnv),
    devDemoMfaCode: env.DEV_DEMO_MFA_CODE?.trim() || '482910',
    workerPollMs: Math.max(100, Number(env.WORKER_POLL_MS || 1000)),
  };
}
