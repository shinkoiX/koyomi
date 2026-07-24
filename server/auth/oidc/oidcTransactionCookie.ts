import {createCipheriv, createDecipheriv, createHash, randomBytes} from 'node:crypto';
import type {Request, Response} from 'express';

import {getAuthSecret} from '../authSecrets.js';
import {readRequestCookie, serializeCookie, shouldUseSecureCookie} from '../../http/cookieUtils.js';

const oidcTransactionCookieName = 'koyomi_oidc_transaction';
const oidcTransactionLifetimeSeconds = 10 * 60;
const encryptionAlgorithm = 'aes-256-gcm';

export interface OidcTransaction {
  codeVerifier: string;
  createdAt: string;
  nonce: string;
  returnTo: string;
  state: string;
}

export function readOidcTransactionCookie(
  request: Request,
  now = new Date(),
): OidcTransaction | null {
  const encryptedValue = readRequestCookie(request, oidcTransactionCookieName);

  if (!encryptedValue) {
    return null;
  }

  try {
    const transaction = decryptTransaction(encryptedValue);
    const createdAt = Date.parse(transaction.createdAt);

    if (
      !Number.isFinite(createdAt)
      || createdAt > now.getTime()
      || now.getTime() - createdAt > oidcTransactionLifetimeSeconds * 1000
    ) {
      return null;
    }

    return transaction;
  } catch {
    return null;
  }
}

export function setOidcTransactionCookie(
  request: Request,
  response: Response,
  transaction: OidcTransaction,
) {
  response.append('Set-Cookie', serializeCookie(
    oidcTransactionCookieName,
    encryptTransaction(transaction),
    {
      expires: new Date(Date.now() + oidcTransactionLifetimeSeconds * 1000),
      httpOnly: true,
      maxAge: oidcTransactionLifetimeSeconds,
      path: '/api/auth/oidc',
      sameSite: 'Lax',
      secure: shouldUseSecureCookie(request),
    },
  ));
}

export function clearOidcTransactionCookie(request: Request, response: Response) {
  response.append('Set-Cookie', serializeCookie(oidcTransactionCookieName, '', {
    expires: new Date(0),
    httpOnly: true,
    maxAge: 0,
    path: '/api/auth/oidc',
    sameSite: 'Lax',
    secure: shouldUseSecureCookie(request),
  }));
}

function encryptTransaction(transaction: OidcTransaction) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(encryptionAlgorithm, getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(transaction), 'utf8'),
    cipher.final(),
  ]);

  return [
    iv.toString('base64url'),
    ciphertext.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
  ].join('.');
}

function decryptTransaction(value: string) {
  const [encodedIv, encodedCiphertext, encodedTag, extraPart] = value.split('.');

  if (!encodedIv || !encodedCiphertext || !encodedTag || extraPart) {
    throw new Error('Invalid OIDC transaction cookie.');
  }

  const decipher = createDecipheriv(
    encryptionAlgorithm,
    getEncryptionKey(),
    Buffer.from(encodedIv, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encodedCiphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
  const value_ = JSON.parse(plaintext) as unknown;

  if (!isOidcTransaction(value_)) {
    throw new Error('Invalid OIDC transaction payload.');
  }

  return value_;
}

function getEncryptionKey() {
  return createHash('sha256').update(getAuthSecret()).digest();
}

function isOidcTransaction(value: unknown): value is OidcTransaction {
  return (
    typeof value === 'object'
    && value !== null
    && 'codeVerifier' in value
    && 'createdAt' in value
    && 'nonce' in value
    && 'returnTo' in value
    && 'state' in value
    && typeof value.codeVerifier === 'string'
    && typeof value.createdAt === 'string'
    && typeof value.nonce === 'string'
    && typeof value.returnTo === 'string'
    && typeof value.state === 'string'
  );
}
