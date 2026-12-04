import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Document } from 'mongodb';
import { DatabaseClient } from '../config/database';

const collectionNames = [
  'users',
  'sessions',
  'hospitals',
  'doctors',
  'patients',
  'medical_records',
  'medical_reports',
  'prescriptions',
  'prescription_versions',
  'consent_requests',
  'consent_grants',
  'appointments',
  'emergency_sos',
  'audit_logs',
  'outbox_events',
] as const;

async function migrate(): Promise<void> {
  const legacyDbPath = path.resolve(
    process.env.LEGACY_DB_PATH?.trim() || 'backend/data/meditrack.db'
  );
  const mongoUri = process.env.MONGODB_URI?.trim();
  const mongoDbName = process.env.MONGODB_DB?.trim() || 'meditrack';

  if (!fs.existsSync(legacyDbPath)) {
    throw new Error(`SQLite database not found at ${legacyDbPath}`);
  }
  if (!mongoUri) {
    throw new Error('Set MONGODB_URI before running the SQLite migration.');
  }

  const sqlite = new DatabaseSync(legacyDbPath);
  const client = new DatabaseClient(mongoUri, mongoDbName);
  try {
    await client.connect();
    const migrations = client.collection<Document & { _id: string; completedAt?: string }>(
      '_migrations'
    );
    if (await migrations.findOne({ _id: 'sqlite-to-mongo-v1' })) {
      console.log('SQLite migration has already been completed for this database.');
      return;
    }

    for (const name of collectionNames) {
      const count = await client.collection(name).countDocuments();
      if (count > 0) {
        throw new Error(
          `MongoDB collection "${name}" is not empty. Refusing to merge SQLite data.`
        );
      }
    }

    const rowsByCollection = new Map<string, Document[]>();
    for (const name of collectionNames) {
      rowsByCollection.set(
        name,
        sqlite.prepare(`SELECT * FROM "${name}"`).all() as Document[]
      );
    }

    const auditRows = rowsByCollection.get('audit_logs') ?? [];
    const maxAuditSequence = auditRows.reduce(
      (max, row) => Math.max(max, Number(row.seq) || 0),
      0
    );
    const counts: Record<string, number> = {};

    await client.transaction(async () => {
      for (const name of collectionNames) {
        const rows = rowsByCollection.get(name) ?? [];
        counts[name] = rows.length;
        if (rows.length > 0) {
          await client.collection(name).insertMany(rows, client.options());
        }
      }

      if (maxAuditSequence > 0) {
        await client.collection<Document & { _id: string; seq: number }>('counters').updateOne(
          { _id: 'audit_logs' },
          { $setOnInsert: { seq: maxAuditSequence } },
          { ...client.options(), upsert: true }
        );
      }

      await migrations.insertOne(
        {
          _id: 'sqlite-to-mongo-v1',
          completedAt: new Date().toISOString(),
          source: path.basename(legacyDbPath),
          collectionCounts: counts,
        },
        client.options()
      );
    });

    console.log(`Migrated SQLite data into MongoDB database "${mongoDbName}".`);
    console.log(`Imported documents by collection: ${JSON.stringify(counts)}`);
  } finally {
    sqlite.close();
    await client.close();
  }
}

void migrate().catch((error: unknown) => {
  console.error('SQLite-to-MongoDB migration failed:', error);
  process.exitCode = 1;
});
