import { Request, Response } from 'express';
import { ReportService } from '../services/report.service';
import { badRequest, forbidden, unauthorized } from '../utils/errors';

export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const reports = await this.reportService.listForPatient(req.user.muhid);
    res.status(200).json({ success: true, data: { reports } });
  };

  upload = async (req: Request, res: Response): Promise<void> => {
    if (!req.user?.muhid) throw forbidden('Patient MUHID context required');
    const data = await this.reportService.uploadPatientReport(
      req.user.muhid,
      req.user.sub,
      req.body ?? {}
    );
    res.status(201).json({ success: true, data });
  };

  issueDownloadToken = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const data = await this.reportService.issueDownloadToken(
      req.user,
      String(req.params.reportId)
    );
    res.status(200).json({ success: true, data });
  };

  download = async (req: Request, res: Response): Promise<void> => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token) throw badRequest('Download token is required');
    const file = await this.reportService.downloadWithToken(
      String(req.params.reportId),
      token
    );
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.status(200).send(file.buffer);
  };
}
