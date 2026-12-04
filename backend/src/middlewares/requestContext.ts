import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { Logger } from '../config/logger';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestContextMiddleware(logger: Logger) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const reqId = (req.headers['x-request-id'] as string | undefined)?.trim() || crypto.randomUUID();
    req.requestId = reqId;
    res.setHeader('X-Request-Id', reqId);

    const start = Date.now();
    res.on('finish', () => {
      logger.info('http_request', {
        requestId: reqId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
        userId: req.user?.sub ?? null,
        role: req.user?.role ?? null,
        tenantId: req.user?.tenantId ?? null,
      });
    });

    next();
  };
}
