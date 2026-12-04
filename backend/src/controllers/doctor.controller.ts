import { Request, Response } from 'express';
import { RecordService } from '../services/record.service';
import { unauthorized } from '../utils/errors';

export class DoctorController {
  constructor(private readonly recordService: RecordService) {}

  lookupPatient = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const data = await this.recordService.lookupPatientForDoctor(
      req.user,
      String(req.params.muhid)
    );
    res.status(200).json({ success: true, data });
  };
}
