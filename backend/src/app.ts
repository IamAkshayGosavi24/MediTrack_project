import express from 'express';
import { DatabaseClient } from './config/database';
import { AppConfig, loadConfig } from './config/env';
import { Logger } from './config/logger';
import { EncryptedVaultStorage } from './config/storage';
import { AdminController } from './controllers/admin.controller';
import { AppointmentController } from './controllers/appointment.controller';
import { AuthController } from './controllers/auth.controller';
import { ConsentController } from './controllers/consent.controller';
import { DoctorController } from './controllers/doctor.controller';
import { HospitalController } from './controllers/hospital.controller';
import { PatientController } from './controllers/patient.controller';
import { PrescriptionController } from './controllers/prescription.controller';
import { ReportController } from './controllers/report.controller';
import { SosController } from './controllers/sos.controller';
import { seedMongoDatabase } from './db/seed';
import { OutboxWorker } from './jobs/outboxWorker';
import { createAuthMiddleware } from './middlewares/auth.middleware';
import { errorHandlerMiddleware, notFoundHandler } from './middlewares/errorHandler';
import { RateLimiter } from './middlewares/rateLimiter';
import { requestContextMiddleware } from './middlewares/requestContext';
import { securityHeadersMiddleware } from './middlewares/securityHeaders';
import { AppointmentRepository } from './repositories/appointment.repository';
import { AuditRepository } from './repositories/audit.repository';
import { ConsentRepository } from './repositories/consent.repository';
import { OutboxRepository } from './repositories/outbox.repository';
import { PatientRepository } from './repositories/patient.repository';
import { PrescriptionRepository } from './repositories/prescription.repository';
import { RecordRepository } from './repositories/record.repository';
import { ReportRepository } from './repositories/report.repository';
import { SosRepository } from './repositories/sos.repository';
import { TenantRepository } from './repositories/tenant.repository';
import { UserRepository } from './repositories/user.repository';
import { createApiV1Router } from './routes';
import { AdminService } from './services/admin.service';
import { AppointmentService } from './services/appointment.service';
import { AuthService } from './services/auth.service';
import { ConsentService } from './services/consent.service';
import { PatientService } from './services/patient.service';
import { PrescriptionService } from './services/prescription.service';
import { RecordService } from './services/record.service';
import { ReportService } from './services/report.service';
import { SosService } from './services/sos.service';
import { TenantService } from './services/tenant.service';

export interface MediTrackBackend {
  app: express.Express;
  config: AppConfig;
  dbClient: DatabaseClient;
  worker: OutboxWorker;
  auditRepo: AuditRepository;
  outboxRepo: OutboxRepository;
  close: () => Promise<void>;
}

export async function createApp(
  overrides: Partial<Record<string, string>> = {}
): Promise<MediTrackBackend> {
  const config = loadConfig(overrides);
  const logger = new Logger(config.nodeEnv === 'test');
  const dbClient = new DatabaseClient(config.mongoUri, config.mongoDb);
  await dbClient.connect();
  if (config.seedDemoData) await seedMongoDatabase(dbClient);

  const storage = new EncryptedVaultStorage(config.storageDir, config.encryptionKey);

  // Repositories
  const auditRepo = new AuditRepository(dbClient);
  const outboxRepo = new OutboxRepository(dbClient);
  const userRepo = new UserRepository(dbClient);
  const patientRepo = new PatientRepository(dbClient);
  const tenantRepo = new TenantRepository(dbClient);
  const consentRepo = new ConsentRepository(dbClient);
  const recordRepo = new RecordRepository(dbClient);
  const reportRepo = new ReportRepository(dbClient);
  const rxRepo = new PrescriptionRepository(dbClient);
  const apptRepo = new AppointmentRepository(dbClient);
  const sosRepo = new SosRepository(dbClient);

  // Services
  const authService = new AuthService(
    dbClient,
    config,
    userRepo,
    patientRepo,
    tenantRepo,
    auditRepo,
    outboxRepo
  );
  const patientService = new PatientService(patientRepo);
  const consentService = new ConsentService(
    dbClient,
    consentRepo,
    patientRepo,
    tenantRepo,
    auditRepo,
    outboxRepo
  );
  const recordService = new RecordService(
    recordRepo,
    patientRepo,
    consentRepo,
    consentService,
    auditRepo
  );
  const reportService = new ReportService(
    dbClient,
    config,
    storage,
    reportRepo,
    recordRepo,
    consentService,
    auditRepo,
    outboxRepo
  );
  const rxService = new PrescriptionService(
    dbClient,
    rxRepo,
    recordRepo,
    patientRepo,
    tenantRepo,
    consentService,
    auditRepo,
    outboxRepo
  );
  const apptService = new AppointmentService(
    dbClient,
    apptRepo,
    tenantRepo,
    auditRepo,
    outboxRepo
  );
  const sosService = new SosService(
    dbClient,
    sosRepo,
    patientRepo,
    tenantRepo,
    auditRepo,
    outboxRepo
  );
  const tenantService = new TenantService(
    dbClient,
    tenantRepo,
    sosRepo,
    auditRepo,
    outboxRepo
  );
  const adminService = new AdminService(dbClient, tenantRepo, auditRepo, outboxRepo);

  const worker = new OutboxWorker(outboxRepo, reportService, logger);

  // Controllers
  const controllers = {
    auth: new AuthController(authService),
    patient: new PatientController(patientService, recordService),
    report: new ReportController(reportService),
    prescription: new PrescriptionController(rxService),
    consent: new ConsentController(consentService),
    doctor: new DoctorController(recordService),
    appointment: new AppointmentController(apptService),
    sos: new SosController(sosService),
    hospital: new HospitalController(tenantService),
    admin: new AdminController(adminService),
  };

  // Middlewares
  const { authenticate, authorizeRoles, requireActiveVerifiedDoctor } = createAuthMiddleware(
    config,
    userRepo,
    tenantRepo
  );
  const rateLimiter = new RateLimiter();

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware(config.corsOrigin, config.nodeEnv));
  app.use(express.json({ limit: '15mb' }));
  app.use(requestContextMiddleware(logger));

  app.use(
    '/api/v1',
    createApiV1Router({
      authenticate,
      authorizeRoles,
      requireActiveVerifiedDoctor,
      rateLimiter,
      healthCheck: async () => ({
        db: await dbClient.ping(),
        lastWorkerTick: worker.lastTickAt,
      }),
      controllers,
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandlerMiddleware(logger, config.nodeEnv));

  return {
    app,
    config,
    dbClient,
    worker,
    auditRepo,
    outboxRepo,
    close: () => {
      worker.stop();
      return dbClient.close();
    },
  };
}
