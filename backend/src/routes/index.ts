import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { AppointmentController } from '../controllers/appointment.controller';
import { AuthController } from '../controllers/auth.controller';
import { ConsentController } from '../controllers/consent.controller';
import { DoctorController } from '../controllers/doctor.controller';
import { HospitalController } from '../controllers/hospital.controller';
import { PatientController } from '../controllers/patient.controller';
import { PrescriptionController } from '../controllers/prescription.controller';
import { ReportController } from '../controllers/report.controller';
import { SosController } from '../controllers/sos.controller';
import { asyncHandler } from '../middlewares/errorHandler';
import { RateLimiter } from '../middlewares/rateLimiter';

export interface RouteDeps {
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware').createAuthMiddleware>['authenticate'];
  authorizeRoles: ReturnType<typeof import('../middlewares/auth.middleware').createAuthMiddleware>['authorizeRoles'];
  requireActiveVerifiedDoctor: ReturnType<
    typeof import('../middlewares/auth.middleware').createAuthMiddleware
  >['requireActiveVerifiedDoctor'];
  rateLimiter: RateLimiter;
  healthCheck: () => Promise<{ db: boolean; lastWorkerTick: string | null }>;
  controllers: {
    auth: AuthController;
    patient: PatientController;
    report: ReportController;
    prescription: PrescriptionController;
    consent: ConsentController;
    doctor: DoctorController;
    appointment: AppointmentController;
    sos: SosController;
    hospital: HospitalController;
    admin: AdminController;
  };
}

export function createApiV1Router(deps: RouteDeps): Router {
  const router = Router();
  const { authenticate, authorizeRoles, requireActiveVerifiedDoctor, rateLimiter, controllers } =
    deps;

  const authRateLimit = rateLimiter.middleware('auth', 30, 60_000);
  const sosRateLimit = rateLimiter.middleware('sos', 15, 60_000);

  // Health
  router.get('/health', asyncHandler(async (_req, res) => {
    const status = await deps.healthCheck();
    res.status(200).json({
      success: true,
      data: {
        status: status.db ? 'ok' : 'degraded',
        uptimeSeconds: Math.round(process.uptime()),
        db: status.db ? 'connected' : 'disconnected',
        worker: status.lastWorkerTick ? 'running' : 'idle',
      },
    });
  }));

  // Auth
  router.post('/auth/login', authRateLimit, asyncHandler(controllers.auth.login));
  router.post('/auth/refresh', authRateLimit, asyncHandler(controllers.auth.refresh));
  router.post('/auth/logout', authenticate, asyncHandler(controllers.auth.logout));
  router.post('/auth/register-patient', authRateLimit, asyncHandler(controllers.auth.registerPatient));
  router.post('/auth/recover', authRateLimit, asyncHandler(controllers.auth.recover));
  router.get('/auth/me', authenticate, asyncHandler(controllers.auth.me));

  // Patient Profile & Timeline
  router.get(
    '/patients/me',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.patient.getMe)
  );
  router.get(
    '/records',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.patient.listRecords)
  );
  router.get(
    '/records/:recordId',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.patient.getRecord)
  );

  // Medical Reports
  router.get(
    '/reports',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.report.list)
  );
  router.post(
    '/reports',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.report.upload)
  );
  router.post(
    '/reports/:reportId/download-token',
    authenticate,
    authorizeRoles('patient', 'doctor'),
    asyncHandler(controllers.report.issueDownloadToken)
  );
  router.get('/reports/:reportId/download', asyncHandler(controllers.report.download));

  // Prescriptions
  router.get(
    '/prescriptions',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.prescription.listForPatient)
  );
  router.post(
    '/prescriptions',
    authenticate,
    authorizeRoles('doctor'),
    requireActiveVerifiedDoctor,
    asyncHandler(controllers.prescription.create)
  );
  router.patch(
    '/prescriptions/:prescriptionId',
    authenticate,
    authorizeRoles('doctor'),
    requireActiveVerifiedDoctor,
    asyncHandler(controllers.prescription.correct)
  );

  // Consents
  router.get(
    '/consents',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.consent.listForPatient)
  );
  router.post(
    '/consents/requests',
    authenticate,
    authorizeRoles('doctor'),
    requireActiveVerifiedDoctor,
    asyncHandler(controllers.consent.createRequest)
  );
  router.post(
    '/consents/requests/:requestId/approve',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.consent.approveRequest)
  );
  router.post(
    '/consents/requests/:requestId/decline',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.consent.declineRequest)
  );
  router.post(
    '/consents/grants',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.consent.createGrant)
  );
  router.post(
    '/consents/grants/revoke-all',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.consent.revokeAll)
  );
  router.post(
    '/consents/grants/:grantId/revoke',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.consent.revokeGrant)
  );

  // Doctor Lookup (Consent-Gated)
  router.get(
    '/doctor/patients/:muhid',
    authenticate,
    authorizeRoles('doctor'),
    requireActiveVerifiedDoctor,
    asyncHandler(controllers.doctor.lookupPatient)
  );

  // Appointments
  router.get(
    '/appointments/doctors',
    authenticate,
    asyncHandler(controllers.appointment.listDoctors)
  );
  router.get(
    '/appointments',
    authenticate,
    authorizeRoles('patient', 'doctor', 'hospital'),
    asyncHandler(controllers.appointment.list)
  );
  router.post(
    '/appointments',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.appointment.book)
  );
  router.post(
    '/appointments/:appointmentId/cancel',
    authenticate,
    authorizeRoles('patient'),
    asyncHandler(controllers.appointment.cancel)
  );

  // Emergency SOS
  router.post(
    '/sos',
    authenticate,
    authorizeRoles('patient'),
    sosRateLimit,
    asyncHandler(controllers.sos.dispatch)
  );
  router.get(
    '/sos',
    authenticate,
    authorizeRoles('patient', 'hospital'),
    asyncHandler(controllers.sos.list)
  );
  router.post(
    '/sos/:sosId/acknowledge',
    authenticate,
    authorizeRoles('hospital'),
    asyncHandler(controllers.sos.acknowledge)
  );

  // Hospital Tenant Operations
  router.get(
    '/hospital/overview',
    authenticate,
    authorizeRoles('hospital'),
    asyncHandler(controllers.hospital.getOverview)
  );
  router.post(
    '/hospital/doctors/invite',
    authenticate,
    authorizeRoles('hospital'),
    asyncHandler(controllers.hospital.inviteDoctor)
  );

  // Platform Admin Governance & Audit
  router.get(
    '/admin/overview',
    authenticate,
    authorizeRoles('admin'),
    asyncHandler(controllers.admin.getOverview)
  );
  router.patch(
    '/admin/hospitals/:hospitalId/status',
    authenticate,
    authorizeRoles('admin'),
    asyncHandler(controllers.admin.setHospitalStatus)
  );
  router.patch(
    '/admin/doctors/:doctorId/status',
    authenticate,
    authorizeRoles('admin'),
    asyncHandler(controllers.admin.setDoctorStatus)
  );
  router.get(
    '/admin/audit-logs',
    authenticate,
    authorizeRoles('admin'),
    asyncHandler(controllers.admin.getAuditLogs)
  );

  return router;
}
