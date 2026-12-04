import { Request, Response } from 'express';
import { SosService } from '../services/sos.service';
import { forbidden, unauthorized } from '../utils/errors';

export class SosController {
  constructor(private readonly sosService: SosService) {}

  dispatch = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const sos = this.sosService.dispatch(req.user.muhid, req.user.sub, req.body ?? {});
    res.status(201).json({ success: true, data: { sos } });
  };

  list = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const sosEvents = this.sosService.listForActor(req.user);
    res.status(200).json({ success: true, data: { sosEvents } });
  };

  acknowledge = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const sos = this.sosService.acknowledge(req.user, String(req.params.sosId));
    res.status(200).json({ success: true, data: { sos } });
  };
}
