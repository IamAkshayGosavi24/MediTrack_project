import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { PortalRole } from '../constants/domain';
import { AuthUser, UserRecord } from '../types';

interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: PortalRole;
  tenantId: string | null;
  patientMuhid: string | null;
  doctorId: string | null;
  mfaSecret: string | null;
  mfaEnabled: number;
  status: 'Active' | 'Suspended';
  createdAt: string;
  updatedAt: string;
}

function mapUser(row: UserRow): UserRecord {
  return {
    ...row,
    mfaEnabled: Boolean(row.mfaEnabled),
  };
}

export function toPublicUser(user: UserRecord): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantId: user.tenantId,
    muhid: user.patientMuhid,
    doctorId: user.doctorId,
    mfaEnabled: user.mfaEnabled,
    status: user.status,
  };
}

export class UserRepository {
  constructor(private readonly client: DatabaseClient) {}

  findById(id: string): UserRecord | null {
    const row = this.client.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;
    return row ? mapUser(row) : null;
  }

  findByEmailAndRole(email: string, role: PortalRole): UserRecord | null {
    const row = this.client.db
      .prepare('SELECT * FROM users WHERE lower(email) = lower(?) AND role = ?')
      .get(email.trim(), role) as UserRow | undefined;
    return row ? mapUser(row) : null;
  }

  findByEmail(email: string): UserRecord | null {
    const row = this.client.db
      .prepare('SELECT * FROM users WHERE lower(email) = lower(?)')
      .get(email.trim()) as UserRow | undefined;
    return row ? mapUser(row) : null;
  }

  findPatientUserByMuhid(muhid: string): UserRecord | null {
    const row = this.client.db
      .prepare("SELECT * FROM users WHERE upper(patientMuhid) = upper(?) AND role = 'patient'")
      .get(muhid.trim()) as UserRow | undefined;
    return row ? mapUser(row) : null;
  }

  createPatientUser(input: {
    email: string;
    passwordHash: string;
    name: string;
    patientMuhid: string;
  }): UserRecord {
    const now = new Date().toISOString();
    const id = `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    this.client.db
      .prepare(
        `INSERT INTO users (id, email, passwordHash, name, role, tenantId, patientMuhid, doctorId, mfaSecret, mfaEnabled, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, 'patient', NULL, ?, NULL, NULL, 0, 'Active', ?, ?)`
      )
      .run(id, input.email.toLowerCase(), input.passwordHash, input.name, input.patientMuhid, now, now);

    return this.findById(id)!;
  }

  createRefreshSession(userId: string, tokenHash: string, expiresAtIso: string): string {
    const id = `SES-${crypto.randomUUID()}`;
    this.client.db
      .prepare(
        `INSERT INTO sessions (id, userId, tokenHash, expiresAt, revokedAt, createdAt)
         VALUES (?, ?, ?, ?, NULL, ?)`
      )
      .run(id, userId, tokenHash, expiresAtIso, new Date().toISOString());
    return id;
  }

  findActiveSessionByTokenHash(
    tokenHash: string
  ): { id: string; userId: string; expiresAt: string } | null {
    const row = this.client.db
      .prepare(
        `SELECT id, userId, expiresAt, revokedAt FROM sessions WHERE tokenHash = ?`
      )
      .get(tokenHash) as
      | { id: string; userId: string; expiresAt: string; revokedAt: string | null }
      | undefined;
    if (!row || row.revokedAt) return null;
    if (new Date(row.expiresAt).getTime() <= Date.now()) return null;
    return { id: row.id, userId: row.userId, expiresAt: row.expiresAt };
  }

  revokeSession(sessionId: string): void {
    this.client.db
      .prepare('UPDATE sessions SET revokedAt = ? WHERE id = ?')
      .run(new Date().toISOString(), sessionId);
  }

  revokeSessionByTokenHash(tokenHash: string): void {
    this.client.db
      .prepare('UPDATE sessions SET revokedAt = ? WHERE tokenHash = ? AND revokedAt IS NULL')
      .run(new Date().toISOString(), tokenHash);
  }
}
