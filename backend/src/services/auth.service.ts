import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { AppConfig } from '../config/env';
import { BLOOD_GROUPS, PortalRole, ROLES } from '../constants/domain';
import { AuditRepository } from '../repositories/audit.repository';
import { OutboxRepository } from '../repositories/outbox.repository';
import { PatientRepository } from '../repositories/patient.repository';
import { TenantRepository } from '../repositories/tenant.repository';
import { toPublicUser, UserRepository } from '../repositories/user.repository';
import { PatientProfile, UserRecord } from '../types';
import {
  AccessTokenPayload,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  signJwt,
  verifyPassword,
  verifyTotpOrDemo,
} from '../utils/crypto';
import { conflict, forbidden, unauthorized } from '../utils/errors';
import {
  assertEmail,
  assertEnum,
  assertIsoDate,
  assertNonEmptyString,
  MUHID_REGEX,
} from '../utils/validation';

export class AuthService {
  constructor(
    private readonly client: DatabaseClient,
    private readonly config: AppConfig,
    private readonly userRepo: UserRepository,
    private readonly patientRepo: PatientRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly auditRepo: AuditRepository,
    private readonly outboxRepo: OutboxRepository
  ) {}

  private async issueTokens(user: UserRecord) {
    const accessToken = signJwt<AccessTokenPayload>(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        muhid: user.patientMuhid,
        doctorId: user.doctorId,
        jti: crypto.randomUUID(),
      },
      this.config.jwtAccessSecret,
      this.config.jwtAccessTtlSeconds
    );

    const refreshToken = generateOpaqueToken(32);
    const expiresAtIso = new Date(
      Date.now() + this.config.refreshTokenTtlDays * 24 * 60 * 60 * 1000
    ).toISOString();
    await this.userRepo.createRefreshSession(user.id, sha256Hex(refreshToken), expiresAtIso);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.jwtAccessTtlSeconds,
    };
  }

  async login(input: {
    identifier: unknown;
    password: unknown;
    role: unknown;
    mfaCode?: unknown;
  }) {
    const role = assertEnum(input.role, ROLES, 'role') as PortalRole;
    const identifier = assertNonEmptyString(input.identifier, 'identifier', 2, 254);
    const password = assertNonEmptyString(input.password, 'password', 1, 128);

    let user: UserRecord | null = null;
    if (role === 'patient' && MUHID_REGEX.test(identifier)) {
      user = await this.userRepo.findPatientUserByMuhid(identifier);
    } else {
      user = await this.userRepo.findByEmailAndRole(identifier, role);
    }

    if (!user || !verifyPassword(password, user.passwordHash)) {
      await this.auditRepo.append({
        event: 'LoginFailed',
        actorTenant: `${identifier} (${role})`,
        outcome: 'Blocked',
        tenantId: user?.tenantId ?? null,
      });
      throw unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    if (user.status !== 'Active') {
      await this.auditRepo.append({
        event: 'LoginBlockedSuspended',
        actorTenant: `${user.email} (${role})`,
        outcome: 'Blocked',
        actorUserId: user.id,
        tenantId: user.tenantId,
      });
      throw forbidden('Account is suspended', 'ACCOUNT_SUSPENDED');
    }

    if (role !== 'patient') {
      const mfaCode = typeof input.mfaCode === 'string' ? input.mfaCode : '';
      const validMfa = verifyTotpOrDemo(
        mfaCode,
        user.mfaSecret,
        this.config.devDemoMfaCode,
        this.config.nodeEnv
      );
      if (!validMfa) {
        await this.auditRepo.append({
          event: 'MfaVerificationFailed',
          actorTenant: `${user.email} → ${user.tenantId ?? 'Platform'}`,
          outcome: 'Blocked',
          actorUserId: user.id,
          tenantId: user.tenantId,
        });
        throw unauthorized('Valid 6-digit MFA code is required', 'MFA_REQUIRED');
      }
    }

    if ((role === 'doctor' || role === 'hospital') && user.tenantId) {
      const hospital = await this.tenantRepo.findHospitalByTenantId(user.tenantId);
      if (!hospital || hospital.status !== 'Active') {
        throw forbidden('Hospital tenant is not active', 'TENANT_NOT_ACTIVE');
      }
    }

    const tokens = await this.issueTokens(user);
    const patientProfile = user.patientMuhid
      ? await this.patientRepo.findByMuhid(user.patientMuhid)
      : null;

    await this.auditRepo.append({
      event: 'UserLoggedIn',
      actorTenant: `${user.patientMuhid ?? user.email} → ${user.tenantId ?? role}`,
      outcome: 'Allowed',
      actorUserId: user.id,
      tenantId: user.tenantId,
      patientMuhid: user.patientMuhid,
    });

    return {
      ...tokens,
      user: toPublicUser(user),
      patientProfile,
    };
  }

  async refresh(rawRefreshToken: unknown) {
    const token = assertNonEmptyString(rawRefreshToken, 'refreshToken', 10, 500);
    const tokenHash = sha256Hex(token);
    const session = await this.userRepo.findActiveSessionByTokenHash(tokenHash);
    if (!session) {
      throw unauthorized('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
    }

    const user = await this.userRepo.findById(session.userId);
    if (!user || user.status !== 'Active') {
      await this.userRepo.revokeSession(session.id);
      throw unauthorized('User account unavailable', 'INVALID_REFRESH_TOKEN');
    }

    return this.client.transaction(async () => {
      await this.userRepo.revokeSession(session.id);
      return this.issueTokens(user);
    });
  }

  async logout(rawRefreshToken?: unknown): Promise<void> {
    if (typeof rawRefreshToken === 'string' && rawRefreshToken.trim()) {
      await this.userRepo.revokeSessionByTokenHash(sha256Hex(rawRefreshToken.trim()));
    }
  }

  async registerPatient(input: {
    name: unknown;
    email: unknown;
    password?: unknown;
    dob: unknown;
    bloodGroup: unknown;
    allergies?: unknown;
    chronicConditions?: unknown;
    emergencyContact?: unknown;
    abhaLinked?: unknown;
  }) {
    const name = assertNonEmptyString(input.name, 'name', 2, 120);
    const email = assertEmail(input.email, 'email');
    const dob = assertIsoDate(input.dob, 'dob', false);
    const bloodGroup = assertEnum(input.bloodGroup, BLOOD_GROUPS, 'bloodGroup');

    const rawPassword =
      typeof input.password === 'string' && input.password.trim().length > 0
        ? assertNonEmptyString(input.password, 'password', 8, 128)
        : `MediTrack#${crypto.randomBytes(8).toString('hex')}`;

    const [duplicate, existingUser] = await Promise.all([
      this.patientRepo.findDuplicate(email, name, dob),
      this.userRepo.findByEmail(email),
    ]);
    if (duplicate || existingUser) {
      await this.auditRepo.append({
        event: 'DuplicateIdentityFlagged',
        actorTenant: `${duplicate?.muhid ?? email} → Registration Review`,
        outcome: 'Blocked',
        patientMuhid: duplicate?.muhid ?? null,
      });
      throw conflict(
        `Potential duplicate identity detected${duplicate ? ` (${duplicate.muhid})` : ''}. Identity conflicts require verified review rather than automatic merging.`,
        'DUPLICATE_IDENTITY_CONFLICT'
      );
    }

    const allergiesList = Array.isArray(input.allergies)
      ? input.allergies.map((a) => String(a).trim()).filter(Boolean)
      : typeof input.allergies === 'string'
        ? input.allergies
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    const chronicConditions =
      typeof input.chronicConditions === 'string' && input.chronicConditions.trim()
        ? input.chronicConditions.trim().slice(0, 300)
        : 'None Reported';

    const emergencyContact =
      typeof input.emergencyContact === 'string' && input.emergencyContact.trim()
        ? input.emergencyContact.trim().slice(0, 200)
        : 'Not specified';

    const abhaLinked = Boolean(input.abhaLinked);

    const nameParts = name.split(/\s+/);
    const initials =
      nameParts
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() ?? '')
        .join('') || 'MT';
    const birthYear = Number(dob.slice(0, 4));
    const currentYear = new Date().getUTCFullYear();
    const age = Math.max(1, currentYear - (Number.isNaN(birthYear) ? 1995 : birthYear));

    return this.client.transaction(async () => {
      let muhid = '';
      for (let i = 0; i < 10; i++) {
        const digits = String(crypto.randomInt(100000, 999999));
        const candidate = `MT-${currentYear}-${digits}`;
        if (!(await this.patientRepo.muhidExists(candidate))) {
          muhid = candidate;
          break;
        }
      }
      if (!muhid) {
        throw new Error('Failed to allocate unique MUHID');
      }

      const patient: PatientProfile = {
        id: `pat-${crypto.randomUUID().slice(0, 8)}`,
        muhid,
        name,
        initials,
        ageGender: `${age}U`,
        dob,
        bloodGroup,
        allergies: allergiesList.length > 0 ? allergiesList : ['None Reported'],
        chronicConditions,
        emergencyContact,
        email,
        abhaLinked,
      };

      await this.patientRepo.create(patient);
      const user = await this.userRepo.createPatientUser({
        email,
        passwordHash: hashPassword(rawPassword),
        name,
        patientMuhid: muhid,
      });

      await this.auditRepo.append({
        event: 'PatientRegistered',
        actorTenant: `${muhid} → Global Identity`,
        outcome: 'Allowed',
        actorUserId: user.id,
        patientMuhid: muhid,
      });

      await this.outboxRepo.enqueue('PatientRegistered', {
        patientMuhid: muhid,
        email,
      });

      const tokens = await this.issueTokens(user);
      return {
        muhid,
        patient,
        user: toPublicUser(user),
        ...tokens,
      };
    });
  }

  async recoverAccount(rawEmail: unknown): Promise<{ message: string; muhidPreserved: boolean }> {
    const email = assertEmail(rawEmail, 'email');
    const user = await this.userRepo.findByEmail(email);

    await this.auditRepo.append({
      event: 'AccountRecoveryRequested',
      actorTenant: user?.patientMuhid
        ? `${user.patientMuhid} → Credential Recovery`
        : `${email} → Recovery Check`,
      outcome: 'Logged',
      actorUserId: user?.id ?? null,
      patientMuhid: user?.patientMuhid ?? null,
    });

    if (user) {
      await this.outboxRepo.enqueue('AccountRecoveryRequested', {
        userId: user.id,
        email: user.email,
        muhidPreserved: true,
      });
    }

    return {
      message: `If ${email} is registered, a signed recovery link has been dispatched. Permanent MUHID remains unchanged.`,
      muhidPreserved: true,
    };
  }

  async getMe(userId: string) {
    const user = await this.userRepo.findById(userId);
    if (!user) throw unauthorized('User not found');
    const patientProfile = user.patientMuhid
      ? await this.patientRepo.findByMuhid(user.patientMuhid)
      : null;
    const hospital = user.tenantId
      ? await this.tenantRepo.findHospitalByTenantId(user.tenantId)
      : null;
    const doctor = user.doctorId ? await this.tenantRepo.findDoctorById(user.doctorId) : null;
    return {
      user: toPublicUser(user),
      patientProfile,
      hospital,
      doctor,
    };
  }
}
