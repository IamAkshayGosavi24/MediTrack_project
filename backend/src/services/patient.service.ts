import { PatientRepository } from '../repositories/patient.repository';
import { notFound } from '../utils/errors';

export class PatientService {
  constructor(private readonly patientRepo: PatientRepository) {}

  getMyProfile(muhid: string) {
    const patient = this.patientRepo.findByMuhid(muhid);
    if (!patient) throw notFound('Patient profile not found');
    return {
      patient,
      qrPayload: `MEDITRACK:MUHID:${patient.muhid}`,
    };
  }
}
