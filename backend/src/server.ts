import { createApp } from './app';
import { Logger } from './config/logger';

const logger = new Logger();
const backend = createApp();

backend.worker.start(backend.config.workerPollMs);

const server = backend.app.listen(backend.config.port, () => {
  logger.info('meditrack_backend_started', {
    port: backend.config.port,
    nodeEnv: backend.config.nodeEnv,
  });
});

function shutdown(signal: string) {
  logger.info('meditrack_backend_shutting_down', { signal });
  server.close(() => {
    backend.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
