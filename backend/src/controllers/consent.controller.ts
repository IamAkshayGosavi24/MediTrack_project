import { Request, Response } from 'express';
import { ConsentService } from '../services/consent.service';
import { forbidden, unauthorized } from '../utils/errors';

export class ConsentController {
  constructor(private readonly consentService: ConsentService) {}

  listForPatient = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const data = await this.consentService.getPatientConsents(req.user.muhid);
    res.status(200).json({ success: true, data });
  };

  createRequest = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const data = await this.consentService.requestPatientConsent(req.user, req.body ?? {});
    res.status(data.alreadyPending ? 200 : 201).json({ success: true, data });
  };

  approveRequest = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const data = await this.consentService.approveRequest(
      req.user.muhid,
      req.user.sub,
      String(req.params.requestId)
    );
    res.status(200).json({ success: true, data });
  };

  declineRequest = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const request = await this.consentService.declineRequest(
      req.user.muhid,
      req.user.sub,
      String(req.params.requestId)
    );
    res.status(200).json({ success: true, data: { request } });
  };

  createGrant = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const grant = await this.consentService.grantDirectAccess(
      req.user.muhid,
      req.user.sub,
      req.body ?? {}
    );
    res.status(201).json({ success: true, data: { grant } });
  };

  revokeGrant = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const grant = await this.consentService.revokeGrant(
      req.user.muhid,
      req.user.sub,
      String(req.params.grantId)
    );
    res.status(200).json({ success: true, data: { grant } });
  };

  revokeAll = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const revokedCount = await this.consentService.revokeAllGrants(req.user.muhid, req.user.sub);
    res.status(200).json({ success: true, data: { revokedCount } });
  };
}
