import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { AuditOutcome } from '../constants/domain';
import { computeAuditHash } from '../db/seed';
import { AuditEvent } from '../types';
import { formatTimestampNow } from '../utils/dates';

interface AuditRow {
  seq: number;
  id: string;
  timestamp: string;
  event: string;
  actorTenant: string;
  outcome: AuditOutcome;
  prevHash: string;
  entryHash: string;
}

export class AuditRepository {
  constructor(private readonly client: DatabaseClient) {}

  append(input: {
    event: string;
    actorTenant: string;
    outcome: AuditOutcome;
    actorUserId?: string | null;
    tenantId?: string | null;
    patientMuhid?: string | null;
  }): AuditEvent {
    const id = `AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const timestamp = formatTimestampNow();
    const last = this.client.db
      .prepare('SELECT entryHash FROM audit_logs ORDER BY seq DESC LIMIT 1')
      .get() as { entryHash: string } | undefined;
    const prevHash = last?.entryHash ?? 'GENESIS';
    const entryHash = computeAuditHash(
      prevHash,
      id,
      timestamp,
      input.event,
      input.actorTenant,
      input.outcome
    );

    this.client.db
      .prepare(
        `INSERT INTO audit_logs (id, timestamp, event, actorTenant, outcome, actorUserId, tenantId, patientMuhid, prevHash, entryHash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        timestamp,
        input.event,
        input.actorTenant,
        input.outcome,
        input.actorUserId ?? null,
        input.tenantId ?? null,
        input.patientMuhid ?? null,
        prevHash,
        entryHash
      );

    return {
      id,
      timestamp,
      event: input.event,
      actorTenant: input.actorTenant,
      outcome: input.outcome,
    };
  }

  list(outcome?: AuditOutcome | 'ALL', limit = 100): AuditEvent[] {
    if (outcome && outcome !== 'ALL') {
      return this.client.db
        .prepare(
          `SELECT id, timestamp, event, actorTenant, outcome
           FROM audit_logs WHERE outcome = ? ORDER BY seq DESC LIMIT ?`
        )
        .all(outcome, limit) as unknown as AuditEvent[];
    }
    return this.client.db
      .prepare(
        `SELECT id, timestamp, event, actorTenant, outcome
         FROM audit_logs ORDER BY seq DESC LIMIT ?`
      )
      .all(limit) as unknown as AuditEvent[];
  }

  verifyChain(): { valid: boolean; checkedCount: number } {
    const rows = this.client.db
      .prepare(
        `SELECT seq, id, timestamp, event, actorTenant, outcome, prevHash, entryHash
         FROM audit_logs ORDER BY seq ASC`
      )
      .all() as unknown as AuditRow[];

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
