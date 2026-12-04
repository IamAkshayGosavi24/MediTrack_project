import crypto from 'node:crypto';
import { Collection, Document } from 'mongodb';
import { DatabaseClient } from '../config/database';
import { OutboxEvent } from '../types';

interface OutboxRow extends Document, OutboxEvent {}

export class OutboxRepository {
  private readonly events: Collection<OutboxRow>;

  constructor(private readonly client: DatabaseClient) {
    this.events = client.collection<OutboxRow>('outbox_events');
  }

  async enqueue(eventType: string, payload: Record<string, unknown>): Promise<string> {
    const id = `OUT-${crypto.randomUUID()}`;
    await this.events.insertOne(
      {
        id,
        eventType,
        payloadJson: JSON.stringify(payload),
        status: 'pending',
        attempts: 0,
        lastError: null,
        createdAt: new Date().toISOString(),
        processedAt: null,
      },
      this.client.options()
    );
    return id;
  }

  async claimPending(limit = 20): Promise<OutboxEvent[]> {
    const claimed: OutboxEvent[] = [];
    for (let index = 0; index < limit; index += 1) {
      const event = await this.events.findOneAndUpdate(
        { status: 'pending' },
        { $set: { status: 'processing' } },
        {
          ...this.client.options(),
          sort: { createdAt: 1 },
          returnDocument: 'after',
        }
      );
      if (!event) break;
      const { _id: _ignored, ...item } = event;
      claimed.push(item);
    }
    return claimed;
  }

  async markProcessed(id: string): Promise<void> {
    await this.events.updateOne(
      { id },
      { $set: { status: 'processed', processedAt: new Date().toISOString() } },
      this.client.options()
    );
  }

  async markFailed(id: string, attempts: number, errMsg: string, maxAttempts = 3): Promise<void> {
    const nextAttempts = attempts + 1;
    const nextStatus = nextAttempts >= maxAttempts ? 'dlq' : 'pending';
    await this.events.updateOne(
      { id },
      { $set: { status: nextStatus, attempts: nextAttempts, lastError: errMsg.slice(0, 500) } },
      this.client.options()
    );
  }

  async listAll(): Promise<OutboxEvent[]> {
    return this.events
      .find({}, this.client.options())
      .sort({ createdAt: -1 })
      .project<OutboxEvent>({ _id: 0 })
      .toArray();
  }
}
