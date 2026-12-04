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

  runOnce(): number {
    this.lastTickAt = new Date().toISOString();
    const events = this.outboxRepo.claimPending(20);
    let processed = 0;

    for (const ev of events) {
      try {
        const payload = JSON.parse(ev.payloadJson) as Record<string, unknown>;
        if (ev.eventType === 'ReportUploaded' && typeof payload.reportId === 'string') {
          this.reportService.scanAndPromoteQuarantinedReport(payload.reportId);
        } else {
          this.logger.info('outbox_event_dispatched', {
            outboxId: ev.id,
            eventType: ev.eventType,
          });
        }
        this.outboxRepo.markProcessed(ev.id);
        processed += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown worker error';
        this.outboxRepo.markFailed(ev.id, ev.attempts, msg);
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
      this.runOnce();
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
