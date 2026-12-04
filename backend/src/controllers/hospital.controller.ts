import { Request, Response } from 'express';
import { TenantService } from '../services/tenant.service';
import { forbidden } from '../utils/errors';

export class HospitalController {
  constructor(private readonly tenantService: TenantService) {}

  getOverview = (req: Request, res: Response): void => {
    if (!req.user?.tenantId) throw forbidden('Hospital tenant context required');
    const data = this.tenantService.getHospitalOverview(req.user.tenantId);
    res.status(200).json({ success: true, data });
  };

  inviteDoctor = (req: Request, res: Response): void => {
    if (!req.user?.tenantId) throw forbidden('Hospital tenant context required');
    const data = this.tenantService.inviteDoctor(
      req.user.tenantId,
      req.user.sub,
      req.body ?? {}
    );
    res.status(201).json({ success: true, data });
  };
}
