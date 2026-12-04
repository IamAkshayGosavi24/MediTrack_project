import crypto from 'node:crypto';
import { DatabaseClient } from '../config/database';
import { OutboxEvent } from '../types';

export class OutboxRepository {
  constructor(private readonly client: DatabaseClient) {}

  enqueue(eventType: string, payload: Record<string, unknown>): string {
    const id = `OUT-${crypto.randomUUID()}`;
    this.client.db
      .prepare(
        `INSERT INTO outbox_events (id, eventType, payloadJson, status, attempts, lastError, createdAt, processedAt)
         VALUES (?, ?, ?, 'pending', 0, NULL, ?, NULL)`
      )
      .run(id, eventType, JSON.stringify(payload), new Date().toISOString());
    return id;
  }

  claimPending(limit = 20): OutboxEvent[] {
    const rows = this.client.db
      .prepare(
        `SELECT id, eventType, payloadJson, status, attempts, lastError, createdAt, processedAt
         FROM outbox_events WHERE status = 'pending' ORDER BY createdAt ASC LIMIT ?`
      )
      .all(limit) as unknown as OutboxEvent[];

    for (const row of rows) {
      this.client.db
        .prepare(`UPDATE outbox_events SET status = 'processing' WHERE id = ?`)
        .run(row.id);
    }
    return rows;
  }

  markProcessed(id: string): void {
    this.client.db
      .prepare(
        `UPDATE outbox_events SET status = 'processed', processedAt = ? WHERE id = ?`
      )
      .run(new Date().toISOString(), id);
  }

  markFailed(id: string, attempts: number, errMsg: string, maxAttempts = 3): void {
    const nextAttempts = attempts + 1;
    const nextStatus = nextAttempts >= maxAttempts ? 'dlq' : 'pending';
    this.client.db
      .prepare(
        `UPDATE outbox_events SET status = ?, attempts = ?, lastError = ? WHERE id = ?`
      )
      .run(nextStatus, nextAttempts, errMsg.slice(0, 500), id);
  }

  listAll(): OutboxEvent[] {
    return this.client.db
      .prepare(
        `SELECT id, eventType, payloadJson, status, attempts, lastError, createdAt, processedAt
         FROM outbox_events ORDER BY createdAt DESC`
      )
      .all() as unknown as OutboxEvent[];
  }
}
