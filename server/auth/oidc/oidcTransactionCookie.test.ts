import assert from 'node:assert/strict';
import type {Request, Response} from 'express';
import test from 'node:test';

import {
  clearOidcTransactionCookie,
  readOidcTransactionCookie,
  setOidcTransactionCookie,
  type OidcTransaction,
} from './oidcTransactionCookie.js';

test('round-trips an encrypted OIDC transaction in a host-only cookie', () => {
  withAuthSecret(() => {
    const transaction: OidcTransaction = {
      codeVerifier: 'code-verifier',
      createdAt: '2026-07-23T10:00:00.000Z',
      nonce: 'nonce',
      returnTo: '/library?view=grid',
      state: 'state',
    };
    const response = createResponse();

    setOidcTransactionCookie(createRequest(''), response, transaction);

    assert.equal(response.cookies.length, 1);
    assert.match(response.cookies[0], /Path=\/api\/auth\/oidc; SameSite=Lax; HttpOnly/);
    assert.doesNotMatch(response.cookies[0], /Domain=/);

    const cookiePair = response.cookies[0].split(';')[0];
    assert.deepEqual(
      readOidcTransactionCookie(
        createRequest(cookiePair),
        new Date('2026-07-23T10:05:00.000Z'),
      ),
      transaction,
    );
  });
});

test('rejects expired or tampered OIDC transaction cookies', () => {
  withAuthSecret(() => {
    const response = createResponse();

    setOidcTransactionCookie(createRequest(''), response, {
      codeVerifier: 'code-verifier',
      createdAt: '2026-07-23T10:00:00.000Z',
      nonce: 'nonce',
      returnTo: '/',
      state: 'state',
    });

    const cookiePair = response.cookies[0].split(';')[0];
    assert.equal(
      readOidcTransactionCookie(
        createRequest(cookiePair),
        new Date('2026-07-23T10:11:00.000Z'),
      ),
      null,
    );
    assert.equal(
      readOidcTransactionCookie(createRequest(`${cookiePair}tampered`)),
      null,
    );
  });
});

test('clears the OIDC transaction cookie with the matching path', () => {
  const response = createResponse();

  clearOidcTransactionCookie(createRequest(''), response);

  assert.match(response.cookies[0], /Max-Age=0/);
  assert.match(response.cookies[0], /Path=\/api\/auth\/oidc/);
});

function createRequest(cookie: string) {
  return {
    header: (name: string) => name.toLowerCase() === 'cookie' ? cookie : undefined,
    protocol: 'http',
  } as Request;
}

function createResponse() {
  return {
    cookies: [] as string[],
    append(name: string, value: string) {
      if (name === 'Set-Cookie') {
        this.cookies.push(value);
      }
      return this;
    },
  } as Response & {cookies: string[]};
}

function withAuthSecret(run: () => void) {
  const originalSecret = process.env.KOYOMI_SECRET_KEY;

  try {
    process.env.KOYOMI_SECRET_KEY = 'oidc-transaction-test-secret';
    run();
  } finally {
    if (originalSecret === undefined) {
      delete process.env.KOYOMI_SECRET_KEY;
    } else {
      process.env.KOYOMI_SECRET_KEY = originalSecret;
    }
  }
}
