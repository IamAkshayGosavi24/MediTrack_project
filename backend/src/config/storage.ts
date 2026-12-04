import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { decryptBufferAes256Gcm, encryptBufferAes256Gcm, sha256Hex } from '../utils/crypto';

export interface StoredObjectMeta {
  storageKey: string;
  ivHex: string;
  tagHex: string;
  sha256: string;
  byteLength: number;
}

export class EncryptedVaultStorage {
  private readonly quarantineDir: string;
  private readonly cleanDir: string;

  constructor(
    private readonly rootDir: string,
    private readonly encryptionKey: Buffer
  ) {
    this.quarantineDir = path.join(rootDir, 'quarantine');
    this.cleanDir = path.join(rootDir, 'clean');
    fs.mkdirSync(this.quarantineDir, { recursive: true });
    fs.mkdirSync(this.cleanDir, { recursive: true });
  }

  putQuarantine(reportId: string, ext: string, plaintext: Buffer): StoredObjectMeta {
    const safeKey = `${reportId}_${crypto.randomUUID()}${ext}`;
    const { ciphertext, ivHex, tagHex } = encryptBufferAes256Gcm(plaintext, this.encryptionKey);
    fs.writeFileSync(path.join(this.quarantineDir, `${safeKey}.enc`), ciphertext);
    return {
      storageKey: safeKey,
      ivHex,
      tagHex,
      sha256: sha256Hex(plaintext),
      byteLength: plaintext.length,
    };
  }

  readQuarantineDecrypted(storageKey: string, ivHex: string, tagHex: string): Buffer {
    const filePath = path.join(this.quarantineDir, `${storageKey}.enc`);
    const ciphertext = fs.readFileSync(filePath);
    return decryptBufferAes256Gcm(ciphertext, this.encryptionKey, ivHex, tagHex);
  }

  promoteToClean(storageKey: string): void {
    const src = path.join(this.quarantineDir, `${storageKey}.enc`);
    const dst = path.join(this.cleanDir, `${storageKey}.enc`);
    if (fs.existsSync(src)) {
      fs.renameSync(src, dst);
    }
  }

  rejectQuarantine(storageKey: string): void {
    const src = path.join(this.quarantineDir, `${storageKey}.enc`);
    if (fs.existsSync(src)) {
      fs.unlinkSync(src);
    }
  }

  readCleanDecrypted(storageKey: string, ivHex: string, tagHex: string): Buffer | null {
    const filePath = path.join(this.cleanDir, `${storageKey}.enc`);
    if (!fs.existsSync(filePath)) return null;
    const ciphertext = fs.readFileSync(filePath);
    return decryptBufferAes256Gcm(ciphertext, this.encryptionKey, ivHex, tagHex);
  }
}
