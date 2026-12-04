import path from 'node:path';
import { ALLOWED_REPORT_EXTENSIONS } from '../constants/domain';
import { badRequest, FieldError } from './errors';

export const MUHID_REGEX = /^MT-\d{4}-\d{6}$/i;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeMuhid(raw: string): string {
  return raw.trim().toUpperCase();
}

export function assertMuhid(raw: unknown, field = 'patientMuhid'): string {
  if (typeof raw !== 'string' || !MUHID_REGEX.test(raw.trim())) {
    throw badRequest('Invalid MUHID format', [
      { field, message: 'Expected MUHID format MT-YYYY-XXXXXX' },
    ]);
  }
  return normalizeMuhid(raw);
}

export function assertNonEmptyString(
  val: unknown,
  field: string,
  minLen = 1,
  maxLen = 300
): string {
  if (typeof val !== 'string') {
    throw badRequest('Validation failed', [{ field, message: `${field} must be a string` }]);
  }
  const trimmed = val.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    throw badRequest('Validation failed', [
      { field, message: `${field} must be between ${minLen} and ${maxLen} characters` },
    ]);
  }
  return trimmed;
}

export function assertEmail(val: unknown, field = 'email'): string {
  const str = assertNonEmptyString(val, field, 3, 254).toLowerCase();
  if (!EMAIL_REGEX.test(str)) {
    throw badRequest('Validation failed', [{ field, message: 'Valid email address is required' }]);
  }
  return str;
}

export function assertIsoDate(val: unknown, field = 'date', allowFuture = true): string {
  const str = assertNonEmptyString(val, field, 10, 10);
  if (!ISO_DATE_REGEX.test(str)) {
    throw badRequest('Validation failed', [{ field, message: `${field} must be YYYY-MM-DD` }]);
  }
  const d = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    throw badRequest('Validation failed', [{ field, message: `${field} is not a valid date` }]);
  }
  if (!allowFuture && d.getTime() > Date.now()) {
    throw badRequest('Validation failed', [{ field, message: `${field} cannot be in the future` }]);
  }
  return str;
}

export function assertEnum<T extends string>(
  val: unknown,
  allowed: readonly T[],
  field: string
): T {
  if (typeof val !== 'string' || !allowed.includes(val as T)) {
    throw badRequest('Validation failed', [
      { field, message: `${field} must be one of: ${allowed.join(', ')}` },
    ]);
  }
  return val as T;
}

export function assertEnumArray<T extends string>(
  val: unknown,
  allowed: readonly T[],
  field: string
): T[] {
  if (!Array.isArray(val) || val.length === 0) {
    throw badRequest('Validation failed', [
      { field, message: `${field} must be a non-empty array` },
    ]);
  }
  const errors: FieldError[] = [];
  const unique = new Set<T>();
  for (const item of val) {
    if (typeof item !== 'string' || !allowed.includes(item as T)) {
      errors.push({ field, message: `Invalid value "${String(item)}" in ${field}` });
    } else {
      unique.add(item as T);
    }
  }
  if (errors.length > 0) {
    throw badRequest('Validation failed', errors);
  }
  return Array.from(unique);
}

export function sanitizeReportFileName(raw: string): { fileName: string; ext: string } {
  const base = path.basename(raw.trim()).replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext = path.extname(base).toLowerCase();
  if (!base || !(ALLOWED_REPORT_EXTENSIONS as readonly string[]).includes(ext)) {
    throw badRequest('Unsupported medical report file type', [
      { field: 'fileName', message: 'Allowed extensions: .pdf, .jpg, .jpeg, .png' },
    ]);
  }
  return { fileName: base.slice(0, 180), ext };
}

export function validateMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;
  if (ext === '.pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  return false;
}
