import { NextFunction, Request, Response } from 'express';
import { Logger } from '../config/logger';
import { AppError } from '../utils/errors';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: 'NOT_FOUND',
    errors: [],
  });
}

export function errorHandlerMiddleware(logger: Logger, nodeEnv: string) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        message: err.message,
        code: err.code,
        errors: err.errors,
      });
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        success: false,
        message: 'Invalid JSON request payload',
        code: 'VALIDATION_ERROR',
        errors: [],
      });
      return;
    }

    const message = err instanceof Error ? err.message : 'Internal server error';
    logger.error('unhandled_error', {
      requestId: req.requestId ?? null,
      errorMessage: message,
      stack: nodeEnv !== 'production' && err instanceof Error ? err.stack : undefined,
    });

    res.status(500).json({
      success: false,
      message: nodeEnv === 'production' ? 'Internal server error' : message,
      code: 'INTERNAL_ERROR',
      errors: [],
    });
  };
}
