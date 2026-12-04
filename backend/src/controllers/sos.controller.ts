import { Request, Response } from 'express';
import { SosService } from '../services/sos.service';
import { forbidden, unauthorized } from '../utils/errors';

export class SosController {
  constructor(private readonly sosService: SosService) {}

  dispatch = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const sos = await this.sosService.dispatch(req.user.muhid, req.user.sub, req.body ?? {});
    res.status(201).json({ success: true, data: { sos } });
  };

  list = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const sosEvents = await this.sosService.listForActor(req.user);
    res.status(200).json({ success: true, data: { sosEvents } });
  };

  acknowledge = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const sos = await this.sosService.acknowledge(req.user, String(req.params.sosId));
    res.status(200).json({ success: true, data: { sos } });
  };
}
