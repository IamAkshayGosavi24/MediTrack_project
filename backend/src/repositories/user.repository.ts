import crypto from 'node:crypto';
import { Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { PortalRole } from '../constants/domain';
import { AuthUser, UserRecord } from '../types';

interface UserRow extends Document {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: PortalRole;
  tenantId: string | null;
  patientMuhid: string | null;
  doctorId: string | null;
  mfaSecret: string | null;
  mfaEnabled: boolean | number;
  status: 'Active' | 'Suspended';
  createdAt: string;
  updatedAt: string;
}

function mapUser(row: UserRow): UserRecord {
  const { _id: _ignored, ...user } = row;
  return {
    ...user,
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
  private readonly users;
  private readonly sessions;

  constructor(private readonly client: DatabaseClient) {
    this.users = client.collection<UserRow>('users');
    this.sessions = client.collection<Document & {
      id: string;
      userId: string;
      tokenHash: string;
      expiresAt: string;
      revokedAt: string | null;
      createdAt: string;
    }>('sessions');
  }

  async findById(id: string): Promise<UserRecord | null> {
    const row = await this.users.findOne({ id }, this.client.options());
    return row ? mapUser(row) : null;
  }

  async findByEmailAndRole(email: string, role: PortalRole): Promise<UserRecord | null> {
    const row = await this.users.findOne(
      { email: email.trim().toLowerCase(), role },
      this.client.options()
    );
    return row ? mapUser(row) : null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.users.findOne(
      { email: email.trim().toLowerCase() },
      this.client.options()
    );
    return row ? mapUser(row) : null;
  }

  async findPatientUserByMuhid(muhid: string): Promise<UserRecord | null> {
    const row = await this.users.findOne(
      { patientMuhid: muhid.trim().toUpperCase(), role: 'patient' },
      this.client.options()
    );
    return row ? mapUser(row) : null;
  }

  async createPatientUser(input: {
    email: string;
    passwordHash: string;
    name: string;
    patientMuhid: string;
  }): Promise<UserRecord> {
    const now = new Date().toISOString();
    const id = `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const user: UserRow = {
      id,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      name: input.name,
      role: 'patient',
      tenantId: null,
      patientMuhid: input.patientMuhid,
      doctorId: null,
      mfaSecret: null,
      mfaEnabled: false,
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    };
    await this.users.insertOne(user, this.client.options());
    return mapUser(user);
  }

  async createRefreshSession(
    userId: string,
    tokenHash: string,
    expiresAtIso: string
  ): Promise<string> {
    const id = `SES-${crypto.randomUUID()}`;
    await this.sessions.insertOne(
      {
        id,
        userId,
        tokenHash,
        expiresAt: expiresAtIso,
        revokedAt: null,
        createdAt: new Date().toISOString(),
      },
      this.client.options()
    );
    return id;
  }

  async findActiveSessionByTokenHash(
    tokenHash: string
  ): Promise<{ id: string; userId: string; expiresAt: string } | null> {
    const row = await this.sessions.findOne({ tokenHash }, this.client.options());
    if (!row || row.revokedAt) return null;
    if (new Date(row.expiresAt).getTime() <= Date.now()) return null;
    return { id: row.id, userId: row.userId, expiresAt: row.expiresAt };
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.sessions.updateOne(
      { id: sessionId },
      { $set: { revokedAt: new Date().toISOString() } },
      this.client.options()
    );
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.sessions.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date().toISOString() } },
      this.client.options()
    );
  }
}
