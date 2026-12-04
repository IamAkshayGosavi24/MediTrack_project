import { Request, Response } from 'express';
import { TenantService } from '../services/tenant.service';
import { forbidden } from '../utils/errors';

export class HospitalController {
  constructor(private readonly tenantService: TenantService) {}

  getOverview = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.tenantId) throw forbidden('Hospital tenant context required');
    const data = await this.tenantService.getHospitalOverview(req.user.tenantId);
    res.status(200).json({ success: true, data });
  };

  inviteDoctor = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.tenantId) throw forbidden('Hospital tenant context required');
    const data = await this.tenantService.inviteDoctor(
      req.user.tenantId,
      req.user.sub,
      req.body ?? {}
    );
    res.status(201).json({ success: true, data });
  };
}
