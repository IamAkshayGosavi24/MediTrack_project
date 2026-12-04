import { Request, Response } from 'express';
import { AppointmentService } from '../services/appointment.service';
import { forbidden, unauthorized } from '../utils/errors';

export class AppointmentController {
  constructor(private readonly apptService: AppointmentService) {}

  listDoctors = (req: Request, res: Response): void => {
    const doctors = this.apptService.listDoctors(
      typeof req.query.specialty === 'string' ? req.query.specialty : undefined,
      typeof req.query.q === 'string' ? req.query.q : undefined
    );
    res.status(200).json({ success: true, data: { doctors } });
  };

  list = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const appointments = this.apptService.listForActor(req.user);
    res.status(200).json({ success: true, data: { appointments } });
  };

  book = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const appointment = this.apptService.book(req.user.muhid, req.user.sub, req.body ?? {});
    res.status(201).json({ success: true, data: { appointment } });
  };

  cancel = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const appointment = this.apptService.cancel(
      req.user.muhid,
      req.user.sub,
      String(req.params.appointmentId)
    );
    res.status(200).json({ success: true, data: { appointment } });
  };
}
