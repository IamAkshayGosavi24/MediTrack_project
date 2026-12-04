import { Logger } from '../config/logger';
import { OutboxRepository } from '../repositories/outbox.repository';
import { ReportService } from '../services/report.service';

export class OutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  public lastTickAt: string | null = null;

  constructor(
    private readonly outboxRepo: OutboxRepository,
    private readonly reportService: ReportService,
    private readonly logger: Logger
  ) {}

  async runOnce(): Promise<number> {
    this.lastTickAt = new Date().toISOString();
    const events = await this.outboxRepo.claimPending(20);
    let processed = 0;

    for (const ev of events) {
      try {
        const payload = JSON.parse(ev.payloadJson) as Record<string, unknown>;
        if (ev.eventType === 'ReportUploaded' && typeof payload.reportId === 'string') {
          await this.reportService.scanAndPromoteQuarantinedReport(payload.reportId);
        } else {
          this.logger.info('outbox_event_dispatched', {
            outboxId: ev.id,
            eventType: ev.eventType,
          });
        }
        await this.outboxRepo.markProcessed(ev.id);
        processed += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown worker error';
        await this.outboxRepo.markFailed(ev.id, ev.attempts, msg);
        this.logger.error('outbox_event_failed', {
          outboxId: ev.id,
          eventType: ev.eventType,
          errorMessage: msg,
        });
      }
    }

    return processed;
  }

  start(intervalMs: number): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.runOnce().catch((err: unknown) => {
        this.logger.error('outbox_worker_tick_failed', {
          errorMessage: err instanceof Error ? err.message : 'Unknown worker error',
        });
      });
    }, intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
