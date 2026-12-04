import { NextFunction, Request, Response } from 'express';
import { tooManyRequests } from '../utils/errors';

interface Bucket {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  middleware(keyPrefix: string, maxRequests: number, windowMs: number) {
    return (req: Request, _res: Response, next: NextFunction): void => {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `${keyPrefix}:${ip}`;
      const now = Date.now();
      const existing = this.buckets.get(key);

      if (!existing || existing.resetAt <= now) {
        this.buckets.set(key, { count: 1, resetAt: now + windowMs });
        next();
        return;
      }

      if (existing.count >= maxRequests) {
        next(tooManyRequests());
        return;
      }

      existing.count += 1;
      next();
    };
  }
}
