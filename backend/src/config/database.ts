import { AsyncLocalStorage } from 'node:async_hooks';
import {
  Collection,
  Db,
  Document,
  MongoClient,
  ClientSession,
} from 'mongodb';

export class DatabaseClient {
  private readonly client: MongoClient;
  private readonly sessions = new AsyncLocalStorage<ClientSession>();
  public readonly db: Db;

  constructor(uri: string, databaseName: string) {
    this.client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
    this.db = this.client.db(databaseName);
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      await this.ping();
      await this.assertTransactionSupport();
      await this.ensureIndexes();
    } catch (error) {
      await this.client.close();
      throw error;
    }
  }

  collection<T extends Document = Document>(name: string): Collection<T> {
    return this.db.collection<T>(name);
  }

  options(): { session?: ClientSession } {
    const session = this.sessions.getStore();
    return session ? { session } : {};
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (this.sessions.getStore()) return fn();
    const session = this.client.startSession();
    let result!: T;
    try {
      await session.withTransaction(async () => {
        result = await this.sessions.run(session, fn);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async ping(): Promise<boolean> {
    await this.db.command({ ping: 1 });
    return true;
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  private async assertTransactionSupport(): Promise<void> {
    const topology = await this.db.admin().command({ hello: 1 });
    if (!topology.setName && topology.msg !== 'isdbgrid' && !topology.serviceId) {
      throw new Error(
        'MongoDB transactions require a replica set or sharded cluster. Configure a local replica set or use MongoDB Atlas.'
      );
    }
  }

  private async ensureIndexes(): Promise<void> {
    const indexes: Array<Promise<string>> = [
      this.collection('users').createIndex({ id: 1 }, { unique: true }),
      this.collection('users').createIndex(
        { email: 1 },
        { unique: true, collation: { locale: 'en', strength: 2 } }
      ),
      this.collection('users').createIndex({ role: 1, tenantId: 1 }),
      this.collection('sessions').createIndex({ id: 1 }, { unique: true }),
      this.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true }),
      this.collection('sessions').createIndex({ userId: 1 }),
      this.collection('hospitals').createIndex({ id: 1 }, { unique: true }),
      this.collection('hospitals').createIndex({ tenantId: 1 }, { unique: true }),
      this.collection('doctors').createIndex({ id: 1 }, { unique: true }),
      this.collection('doctors').createIndex({ registrationNumber: 1 }, { unique: true }),
      this.collection('doctors').createIndex({ tenantId: 1, status: 1 }),
      this.collection('patients').createIndex({ id: 1 }, { unique: true }),
      this.collection('patients').createIndex({ muhid: 1 }, { unique: true }),
      this.collection('patients').createIndex(
        { email: 1 },
        { unique: true, collation: { locale: 'en', strength: 2 } }
      ),
      this.collection('patients').createIndex(
        { name: 1, dob: 1 },
        { collation: { locale: 'en', strength: 2 } }
      ),
      this.collection('medical_records').createIndex({ id: 1 }, { unique: true }),
      this.collection('medical_records').createIndex({ patientMuhid: 1, isoDate: -1 }),
      this.collection('medical_records').createIndex({ tenantId: 1, patientMuhid: 1 }),
      this.collection('medical_reports').createIndex({ id: 1 }, { unique: true }),
      this.collection('medical_reports').createIndex({ patientMuhid: 1, createdAt: -1 }),
      this.collection('prescriptions').createIndex({ id: 1 }, { unique: true }),
      this.collection('prescriptions').createIndex(
        { idempotencyKey: 1 },
        { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
      ),
      this.collection('prescriptions').createIndex({ patientMuhid: 1, createdAt: -1 }),
      this.collection('prescriptions').createIndex({ tenantId: 1, patientMuhid: 1 }),
      this.collection('prescription_versions').createIndex({ id: 1 }, { unique: true }),
      this.collection('prescription_versions').createIndex(
        { prescriptionId: 1, version: 1 },
        { unique: true }
      ),
      this.collection('consent_requests').createIndex({ id: 1 }, { unique: true }),
      this.collection('consent_requests').createIndex({ patientMuhid: 1, status: 1 }),
      this.collection('consent_grants').createIndex({ id: 1 }, { unique: true }),
      this.collection('consent_grants').createIndex({
        patientMuhid: 1,
        tenantId: 1,
        status: 1,
        expiresAtIso: 1,
      }),
      this.collection('appointments').createIndex({ id: 1 }, { unique: true }),
      this.collection('appointments').createIndex({ patientMuhid: 1, createdAt: -1 }),
      this.collection('appointments').createIndex({ tenantId: 1, isoDate: 1 }),
      this.collection('emergency_sos').createIndex({ id: 1 }, { unique: true }),
      this.collection('emergency_sos').createIndex({ tenantId: 1, status: 1 }),
      this.collection('audit_logs').createIndex({ id: 1 }, { unique: true }),
      this.collection('audit_logs').createIndex({ seq: 1 }, { unique: true }),
      this.collection('outbox_events').createIndex({ id: 1 }, { unique: true }),
      this.collection('outbox_events').createIndex({ status: 1, createdAt: 1 }),
    ];

    await Promise.all(indexes);
  }
}
