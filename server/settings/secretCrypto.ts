import {createCipheriv, createDecipheriv, createHash, randomBytes} from 'node:crypto';

import {loadDotEnvFile} from '../env.js';

const algorithm = 'aes-256-gcm';

export interface EncryptedSecretRecord {
  ciphertext: string;
  iv: string;
  tag: string;
}

export class MissingSecretKeyError extends Error {
  constructor() {
    super('KOYOMI_SECRET_KEY is required to encrypt plugin secrets.');
    this.name = 'MissingSecretKeyError';
  }
}

export function encryptSecret(value: string): EncryptedSecretRecord {
  const iv = randomBytes(12);
  const cipher = createCipheriv(algorithm, getSecretKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

export function decryptSecret(record: EncryptedSecretRecord) {
  const decipher = createDecipheriv(algorithm, getSecretKey(), Buffer.from(record.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'));

  return Buffer.concat([
    decipher.update(Buffer.from(record.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

export function isEncryptedSecretRecord(value: unknown): value is EncryptedSecretRecord {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.ciphertext === 'string'
    && typeof record.iv === 'string'
    && typeof record.tag === 'string'
  );
}

function getSecretKey() {
  loadDotEnvFile();

  const rawSecretKey = process.env.KOYOMI_SECRET_KEY?.trim();

  if (!rawSecretKey) {
    throw new MissingSecretKeyError();
  }

  return createHash('sha256').update(rawSecretKey).digest();
}
