import assert from 'node:assert/strict';
import type {Request, Response} from 'express';
import test from 'node:test';

import {clearAuthSessionCookie, getAuthSessionCookieToken, setAuthSessionCookie} from './authCookies.js';

test('reads auth session token from configured cookie name', () => {
  withCookieEnv({KOYOMI_AUTH_COOKIE_NAME: 'koyomi_test_session'}, () => {
    const request = createRequest({
      cookie: 'other=value; koyomi_test_session=session-token%20123',
    });

    assert.equal(getAuthSessionCookieToken(request), 'session-token 123');
  });
});

test('sets auth session cookie as HttpOnly same-site cookie', () => {
  withCookieEnv({
    KOYOMI_AUTH_COOKIE_DOMAIN: '.example.com',
    KOYOMI_AUTH_COOKIE_SECURE: 'true',
  }, () => {
    const request = createRequest({});
    const response = createResponse();

    setAuthSessionCookie(request, response, 'session-token', new Date(Date.now() + 60_000).toISOString());

    assert.equal(response.cookies.length, 1);
    assert.match(response.cookies[0], /^koyomi_session=session-token; Max-Age=\d+; Expires=/);
    assert.match(response.cookies[0], /; Path=\/; SameSite=Lax; Domain=\.example\.com; HttpOnly; Secure$/);
  });
});

test('clears auth session cookie with matching cookie attributes', () => {
  withCookieEnv({KOYOMI_AUTH_COOKIE_SECURE: 'false'}, () => {
    const request = createRequest({});
    const response = createResponse();

    clearAuthSessionCookie(request, response);

    assert.equal(response.cookies[0], 'koyomi_session=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax; HttpOnly');
  });
});

function createRequest(headers: Record<string, string>, protocol = 'http') {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );

  return {
    header: (name: string) => normalizedHeaders[name.toLowerCase()],
    protocol,
  } as Request;
}

function createResponse() {
  const response = {
    cookies: [] as string[],
    append(name: string, value: string) {
      if (name === 'Set-Cookie') {
        this.cookies.push(value);
      }

      return this;
    },
  };

  return response as Response & {cookies: string[]};
}

function withCookieEnv(env: Record<string, string>, run: () => void) {
  const managedKeys = [
    'KOYOMI_AUTH_COOKIE_DOMAIN',
    'KOYOMI_AUTH_COOKIE_NAME',
    'KOYOMI_AUTH_COOKIE_SECURE',
    'KOYOMI_PUBLIC_ORIGIN',
  ];
  const originalValues = new Map(managedKeys.map((key) => [key, process.env[key]]));

  try {
    for (const key of managedKeys) {
      delete process.env[key];
    }

    for (const [key, value] of Object.entries(env)) {
      process.env[key] = value;
    }

    run();
  } finally {
    for (const [key, value] of originalValues) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}
