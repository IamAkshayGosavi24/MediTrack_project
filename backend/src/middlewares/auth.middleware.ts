import { NextFunction, Request, Response } from 'express';
import { AppConfig } from '../config/env';
import { PortalRole } from '../constants/domain';
import { TenantRepository } from '../repositories/tenant.repository';
import { UserRepository } from '../repositories/user.repository';
import { AccessTokenPayload, verifyJwt } from '../utils/crypto';
import { forbidden, unauthorized } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export function createAuthMiddleware(
  config: AppConfig,
  userRepo: UserRepository,
  tenantRepo: TenantRepository
) {
  const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
    void (async () => {
      const token = extractBearerToken(req);
      if (!token) {
        next(unauthorized('Missing Bearer access token'));
        return;
      }
      const payload = verifyJwt<AccessTokenPayload>(token, config.jwtAccessSecret);
      if (!payload) {
        next(unauthorized('Invalid or expired access token'));
        return;
      }

      const user = await userRepo.findById(payload.sub);
      if (!user) {
        next(unauthorized('Authenticated user no longer exists'));
        return;
      }
      if (user.status !== 'Active') {
        next(forbidden('User account is suspended', 'ACCOUNT_SUSPENDED'));
        return;
      }

      if ((user.role === 'doctor' || user.role === 'hospital') && user.tenantId) {
        const hospital = await tenantRepo.findHospitalByTenantId(user.tenantId);
        if (!hospital || hospital.status !== 'Active') {
          next(
            forbidden(
              'Hospital tenant is not active for this session',
              'TENANT_NOT_ACTIVE'
            )
          );
          return;
        }
      }

      req.user = {
        ...payload,
        role: user.role,
        tenantId: user.tenantId,
        muhid: user.patientMuhid,
        doctorId: user.doctorId,
      };
      next();
    })().catch(next);
  };

  const authorizeRoles = (...allowedRoles: PortalRole[]) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
      if (!req.user) {
        next(unauthorized());
        return;
      }
      if (!allowedRoles.includes(req.user.role)) {
        next(forbidden('Role is not permitted for this operation'));
        return;
      }
      next();
    };
  };

  const requireActiveVerifiedDoctor = (
    req: Request,
    _res: Response,
    next: NextFunction
  ): void => {
    void (async () => {
      if (!req.user || req.user.role !== 'doctor' || !req.user.doctorId || !req.user.tenantId) {
        next(forbidden('Verified clinician membership required'));
        return;
      }
      const doc = await tenantRepo.findDoctorById(req.user.doctorId);
      if (!doc || doc.tenantId !== req.user.tenantId || doc.status !== 'Active') {
        next(
          forbidden(
            'Clinician credentials must be verified and Active to access patient workflows',
            'DOCTOR_NOT_VERIFIED'
          )
        );
        return;
      }
      next();
    })().catch(next);
  };

  return { authenticate, authorizeRoles, requireActiveVerifiedDoctor };
}
