import crypto from 'node:crypto';
import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { AuditOutcome } from '../constants/domain';
import { computeAuditHash } from '../db/seed';
import { AuditEvent } from '../types';
import { formatTimestampNow } from '../utils/dates';

interface AuditRow extends Document {
  seq: number;
  id: string;
  timestamp: string;
  event: string;
  actorTenant: string;
  outcome: AuditOutcome;
  actorUserId: string | null;
  tenantId: string | null;
  patientMuhid: string | null;
  prevHash: string;
  entryHash: string;
}

export class AuditRepository {
  private readonly logs: Collection<AuditRow>;

  constructor(private readonly client: DatabaseClient) {
    this.logs = client.collection<AuditRow>('audit_logs');
  }

  async append(input: {
    event: string;
    actorTenant: string;
    outcome: AuditOutcome;
    actorUserId?: string | null;
    tenantId?: string | null;
    patientMuhid?: string | null;
  }): Promise<AuditEvent> {
    return this.client.transaction(async () => {
      const id = `AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const timestamp = formatTimestampNow();
      const counters = this.client.collection<Document & { _id: string; seq: number }>('counters');
      const counter = await counters.findOneAndUpdate(
        { _id: 'audit_logs' },
        { $inc: { seq: 1 } },
        { ...this.client.options(), upsert: true, returnDocument: 'after' }
      );
      if (!counter) throw new Error('Failed to allocate audit sequence.');

      const last = await this.logs
        .find({}, { ...this.client.options(), projection: { entryHash: 1 } })
        .sort({ seq: -1 })
        .limit(1)
        .next();
      const prevHash = last?.entryHash ?? 'GENESIS';
      const entryHash = computeAuditHash(
        prevHash,
        id,
        timestamp,
        input.event,
        input.actorTenant,
        input.outcome
      );

      await this.logs.insertOne(
        {
          seq: counter.seq,
          id,
          timestamp,
          event: input.event,
          actorTenant: input.actorTenant,
          outcome: input.outcome,
          actorUserId: input.actorUserId ?? null,
          tenantId: input.tenantId ?? null,
          patientMuhid: input.patientMuhid?.toUpperCase() ?? null,
          prevHash,
          entryHash,
        },
        this.client.options()
      );

      return {
        id,
        timestamp,
        event: input.event,
        actorTenant: input.actorTenant,
        outcome: input.outcome,
      };
    });
  }

  async list(outcome?: AuditOutcome | 'ALL', limit = 100): Promise<AuditEvent[]> {
    const filter = outcome && outcome !== 'ALL' ? { outcome } : {};
    return this.logs
      .find(filter, this.client.options())
      .sort({ seq: -1 })
      .limit(limit)
      .project<AuditEvent>({ _id: 0, id: 1, timestamp: 1, event: 1, actorTenant: 1, outcome: 1 })
      .toArray();
  }

  async verifyChain(): Promise<{ valid: boolean; checkedCount: number }> {
    const rows = await this.logs
      .find({}, this.client.options())
      .sort({ seq: 1 })
      .project<AuditRow>({ _id: 0 })
      .toArray();

    let expectedPrev = 'GENESIS';
    for (const row of rows) {
      if (row.prevHash !== expectedPrev) {
        return { valid: false, checkedCount: rows.length };
      }
      const recomputed = computeAuditHash(
        row.prevHash,
        row.id,
        row.timestamp,
        row.event,
        row.actorTenant,
        row.outcome
      );
      if (recomputed !== row.entryHash) {
        return { valid: false, checkedCount: rows.length };
      }
      expectedPrev = row.entryHash;
    }
    return { valid: true, checkedCount: rows.length };
  }
}
