import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  decryptBufferAes256Gcm,
  encryptBufferAes256Gcm,
  generateTotp,
  hashPassword,
  signJwt,
  verifyJwt,
  verifyPassword,
  verifyTotpOrDemo,
} from '../../src/utils/crypto';
import { sanitizeReportFileName, validateMagicBytes } from '../../src/utils/validation';

test('scrypt password hashing verifies correct password and rejects wrong password', () => {
  const hash = hashPassword('StrongPass!2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('StrongPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
});

test('JWT signing verifies valid token and rejects tampered or expired tokens', () => {
  const secret = 'test-secret-key-at-least-32-chars-long';
  const token = signJwt({ sub: 'USR-1', role: 'patient' }, secret, 60);
  const decoded = verifyJwt<{ sub: string; role: string; exp: number }>(token, secret);
  assert.equal(decoded?.sub, 'USR-1');
  assert.equal(decoded?.role, 'patient');

  const parts = token.split('.');
  const tampered = `${parts[0]}.${parts[1]}.invalid_sig`;
  assert.equal(verifyJwt(tampered, secret), null);

  const expired = signJwt({ sub: 'USR-1' }, secret, -5);
  assert.equal(verifyJwt(expired, secret), null);
});

test('TOTP verification validates RFC6238 code and blocks demo bypass in production', () => {
  const secret = 'JBSWY3DPEHPK3PXP';
  const code = generateTotp(secret);
  assert.equal(verifyTotpOrDemo(code, secret, '482910', 'production'), true);
  assert.equal(verifyTotpOrDemo('482910', secret, '482910', 'development'), true);
  assert.equal(verifyTotpOrDemo('482910', secret, '482910', 'production'), false);
});

test('AES-256-GCM encryption round-trips plaintext and detects tampering', () => {
  const key = crypto.randomBytes(32);
  const plaintext = Buffer.from('%PDF-1.4\nConfidential Lab Report\n', 'utf8');
  const { ciphertext, ivHex, tagHex } = encryptBufferAes256Gcm(plaintext, key);

  assert.notEqual(ciphertext.toString('utf8'), plaintext.toString('utf8'));
  const decrypted = decryptBufferAes256Gcm(ciphertext, key, ivHex, tagHex);
  assert.deepEqual(decrypted, plaintext);

  const corrupted = Buffer.from(ciphertext);
  corrupted[0] ^= 0xff;
  assert.throws(() => decryptBufferAes256Gcm(corrupted, key, ivHex, tagHex));
});

test('Report filename sanitization and magic-byte validation enforce allowed formats', () => {
  const clean = sanitizeReportFileName('../../path/Blood Test (2026).pdf');
  assert.equal(clean.ext, '.pdf');
  assert.equal(clean.fileName, 'Blood_Test__2026_.pdf');

  assert.throws(() => sanitizeReportFileName('malware.exe'));
  assert.equal(validateMagicBytes(Buffer.from('%PDF-1.7 test'), '.pdf'), true);
  assert.equal(validateMagicBytes(Buffer.from('MZ executable'), '.pdf'), false);
  assert.equal(validateMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]), '.png'), true);
  assert.equal(validateMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), '.jpg'), true);
});
