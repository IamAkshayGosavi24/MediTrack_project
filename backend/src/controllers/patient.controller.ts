import { Request, Response } from 'express';
import { PatientService } from '../services/patient.service';
import { RecordService } from '../services/record.service';
import { forbidden } from '../utils/errors';

export class PatientController {
  constructor(
    private readonly patientService: PatientService,
    private readonly recordService: RecordService
  ) {}

  getMe = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const data = await this.patientService.getMyProfile(req.user.muhid);
    res.status(200).json({ success: true, data });
  };

  listRecords = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
    const data = await this.recordService.listForPatient(req.user.muhid, {
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      hospital: typeof req.query.hospital === 'string' ? req.query.hospital : undefined,
      doctor: typeof req.query.doctor === 'string' ? req.query.doctor : undefined,
      limit: limitRaw && !Number.isNaN(limitRaw) ? limitRaw : undefined,
      cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
    });
    res.status(200).json({ success: true, data });
  };

  getRecord = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const record = await this.recordService.getRecordForPatient(
      req.user.muhid,
      String(req.params.recordId)
    );
    res.status(200).json({ success: true, data: { record } });
  };
}
