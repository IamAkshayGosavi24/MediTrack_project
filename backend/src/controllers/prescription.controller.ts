import { Request, Response } from 'express';
import { PrescriptionService } from '../services/prescription.service';
import { forbidden, unauthorized } from '../utils/errors';

export class PrescriptionController {
  constructor(private readonly rxService: PrescriptionService) {}

  listForPatient = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const prescriptions = await this.rxService.listForPatient(req.user.muhid);
    res.status(200).json({ success: true, data: { prescriptions } });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : undefined;
    const data = await this.rxService.createPrescription(req.user, {
      ...(req.body ?? {}),
      idempotencyKey,
    });
    res.status(201).json({ success: true, data });
  };

  correct = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const prescription = await this.rxService.correctPrescription(
      req.user,
      String(req.params.prescriptionId),
      req.body ?? {}
    );
    res.status(200).json({ success: true, data: { prescription } });
  };
}
