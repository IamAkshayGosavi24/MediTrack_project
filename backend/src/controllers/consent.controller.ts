import { Request, Response } from 'express';
import { ConsentService } from '../services/consent.service';
import { forbidden, unauthorized } from '../utils/errors';

export class ConsentController {
  constructor(private readonly consentService: ConsentService) {}

  listForPatient = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const data = this.consentService.getPatientConsents(req.user.muhid);
    res.status(200).json({ success: true, data });
  };

  createRequest = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const data = this.consentService.requestPatientConsent(req.user, req.body ?? {});
    res.status(data.alreadyPending ? 200 : 201).json({ success: true, data });
  };

  approveRequest = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const data = this.consentService.approveRequest(
      req.user.muhid,
      req.user.sub,
      String(req.params.requestId)
    );
    res.status(200).json({ success: true, data });
  };

  declineRequest = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const request = this.consentService.declineRequest(
      req.user.muhid,
      req.user.sub,
      String(req.params.requestId)
    );
    res.status(200).json({ success: true, data: { request } });
  };

  createGrant = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const grant = this.consentService.grantDirectAccess(
      req.user.muhid,
      req.user.sub,
      req.body ?? {}
    );
    res.status(201).json({ success: true, data: { grant } });
  };

  revokeGrant = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const grant = this.consentService.revokeGrant(
      req.user.muhid,
      req.user.sub,
      String(req.params.grantId)
    );
    res.status(200).json({ success: true, data: { grant } });
  };

  revokeAll = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const revokedCount = this.consentService.revokeAllGrants(req.user.muhid, req.user.sub);
    res.status(200).json({ success: true, data: { revokedCount } });
  };
}
