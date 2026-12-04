import { Request, Response } from 'express';
import { AdminService } from '../services/admin.service';
import { unauthorized } from '../utils/errors';

export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  getOverview = (req: Request, res: Response): void => {
    const outcome = typeof req.query.outcome === 'string' ? req.query.outcome : undefined;
    const data = this.adminService.getOverview(outcome);
    res.status(200).json({ success: true, data });
  };

  setHospitalStatus = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const hospital = this.adminService.setHospitalStatus(
      String(req.params.hospitalId),
      req.user.sub,
      req.body?.status
    );
    res.status(200).json({ success: true, data: { hospital } });
  };

  setDoctorStatus = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const doctor = this.adminService.setDoctorStatus(
      String(req.params.doctorId),
      req.user.sub,
      req.body?.status
    );
    res.status(200).json({ success: true, data: { doctor } });
  };

  getAuditLogs = (req: Request, res: Response): void => {
    const outcome = typeof req.query.outcome === 'string' ? req.query.outcome : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 100;
    const data = this.adminService.getAuditLogs(outcome, Number.isNaN(limit) ? 100 : limit);
    res.status(200).json({ success: true, data });
  };
}
