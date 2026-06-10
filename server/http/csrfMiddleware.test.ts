import assert from 'node:assert/strict';
import type {NextFunction, Request, Response} from 'express';
import test from 'node:test';

import {createAuthCsrfToken} from '../auth/authCsrf.js';
import {hasValidCsrfToken, requireCsrfToken} from './csrfMiddleware.js';

test('accepts unsafe requests with matching auth cookie and CSRF header', () => {
  withAuthSecret(() => {
    const csrfToken = createAuthCsrfToken('session-token');
    const request = createRequest('POST', {
      cookie: 'koyomi_session=session-token',
      'x-koyomi-csrf': csrfToken,
    });
    const response = createResponse();
    let nextCalled = false;

    requireCsrfToken(request, response, (() => {
      nextCalled = true;
    }) as NextFunction);

    assert.equal(hasValidCsrfToken(request), true);
    assert.equal(nextCalled, true);
    assert.equal(response.statusCode, undefined);
  });
});

test('rejects unsafe requests without matching CSRF token', () => {
  withAuthSecret(() => {
    const request = createRequest('PATCH', {
      cookie: 'koyomi_session=session-token',
      'x-koyomi-csrf': 'invalid-token',
    });
    const response = createResponse();
    let nextCalled = false;

    requireCsrfToken(request, response, (() => {
      nextCalled = true;
    }) as NextFunction);

    assert.equal(nextCalled, false);
    assert.equal(response.statusCode, 403);
    assert.deepEqual(response.body, {error: 'CSRF token is invalid or missing.'});
  });
});

test('allows safe requests without CSRF token', () => {
  const request = createRequest('GET', {});
  const response = createResponse();
  let nextCalled = false;

  requireCsrfToken(request, response, (() => {
    nextCalled = true;
  }) as NextFunction);

  assert.equal(nextCalled, true);
  assert.equal(response.statusCode, undefined);
});

function createRequest(method: string, headers: Record<string, string>) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );

  return {
    header: (name: string) => normalizedHeaders[name.toLowerCase()],
    method,
  } as Request;
}

function createResponse() {
  const response = {
    body: undefined as unknown,
    statusCode: undefined as number | undefined,
    json(body: unknown) {
      this.body = body;
      return this;
    },
    status(statusCode: number) {
      this.statusCode = statusCode;
      return this;
    },
  };

  return response as Response & {body: unknown; statusCode: number | undefined};
}

function withAuthSecret(run: () => void) {
  const originalSecretKey = process.env.KOYOMI_SECRET_KEY;

  try {
    process.env.KOYOMI_SECRET_KEY = 'csrf-middleware-test-secret';
    run();
  } finally {
    if (originalSecretKey === undefined) {
      delete process.env.KOYOMI_SECRET_KEY;
    } else {
      process.env.KOYOMI_SECRET_KEY = originalSecretKey;
    }
  }
}
