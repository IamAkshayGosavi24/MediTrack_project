export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly errors: FieldError[] = []
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function badRequest(message: string, errors: FieldError[] = [], code = 'VALIDATION_ERROR') {
  return new AppError(400, code, message, errors);
}

export function unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

export function forbidden(message = 'Access denied', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

export function notFound(message = 'Resource not found', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

export function conflict(message: string, code = 'CONFLICT') {
  return new AppError(409, code, message);
}

export function payloadTooLarge(message = 'Uploaded file exceeds maximum allowed size') {
  return new AppError(413, 'PAYLOAD_TOO_LARGE', message);
}

export function tooManyRequests(message = 'Too many requests, please try again later') {
  return new AppError(429, 'RATE_LIMIT_EXCEEDED', message);
}
