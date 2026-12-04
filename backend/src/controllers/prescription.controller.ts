import { Request, Response } from 'express';
import { PrescriptionService } from '../services/prescription.service';
import { forbidden, unauthorized } from '../utils/errors';

export class PrescriptionController {
  constructor(private readonly rxService: PrescriptionService) {}

  listForPatient = (req: Request, res: Response): void => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const prescriptions = this.rxService.listForPatient(req.user.muhid);
    res.status(200).json({ success: true, data: { prescriptions } });
  };

  create = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : undefined;
    const data = this.rxService.createPrescription(req.user, {
      ...(req.body ?? {}),
      idempotencyKey,
    });
    res.status(201).json({ success: true, data });
  };

  correct = (req: Request, res: Response): void => {
    if (!req.user) throw unauthorized();
    const prescription = this.rxService.correctPrescription(
      req.user,
      String(req.params.prescriptionId),
      req.body ?? {}
    );
    res.status(200).json({ success: true, data: { prescription } });
  };
}
