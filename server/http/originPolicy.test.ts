import assert from 'node:assert/strict';
import type {NextFunction, Request, Response} from 'express';
import test from 'node:test';

import {applyAllowedOriginHeaders, requireAllowedOriginForUnsafeMethods} from './originPolicy.js';

const allowedOrigin = 'https://koyomi.example.com';
const allowedHost = 'koyomi.example.com';

test('answers CORS preflight for configured allowed origin', () => {
  withOriginEnv({KOYOMI_ALLOWED_ORIGINS: allowedOrigin}, () => {
    const request = createRequest('OPTIONS', {
      origin: allowedOrigin,
    });
    const response = createResponse();
    let nextCalled = false;

    applyAllowedOriginHeaders(request, response, (() => {
      nextCalled = true;
    }) as NextFunction);

    assert.equal(nextCalled, false);
    assert.equal(response.statusCode, 204);
    assert.equal(response.headers['Access-Control-Allow-Origin'], allowedOrigin);
    assert.equal(response.headers['Access-Control-Allow-Credentials'], 'true');
    assert.equal(response.headers['Access-Control-Allow-Headers'], 'Content-Type, X-Koyomi-CSRF');
  });
});

test('allows both KOYOMI_PUBLIC_ORIGIN and KOYOMI_ALLOWED_ORIGINS together', () => {
  withOriginEnv(
    {
      KOYOMI_ALLOWED_ORIGINS: 'https://secondary.example.com',
      KOYOMI_PUBLIC_ORIGIN: allowedOrigin,
    },
    () => {
      const request = createRequest('OPTIONS', {
        origin: allowedOrigin,
      });
      const response = createResponse();

      applyAllowedOriginHeaders(request, response, (() => {}) as NextFunction);

      assert.equal(response.statusCode, 204);
      assert.equal(response.headers['Access-Control-Allow-Origin'], allowedOrigin);
    },
  );
});

test('allows unsafe requests from configured host', () => {
  withOriginEnv({KOYOMI_ALLOWED_HOSTS: allowedHost}, () => {
    const request = createRequest('POST', {
      origin: allowedOrigin,
    });
    const response = createResponse();
    let nextCalled = false;

    requireAllowedOriginForUnsafeMethods(request, response, (() => {
      nextCalled = true;
    }) as NextFunction);

    assert.equal(nextCalled, true);
    assert.equal(response.statusCode, undefined);
  });
});

test('allows unsafe requests from same origin', () => {
  const request = createRequest('POST', {
    host: 'localhost:11114',
    origin: 'http://localhost:11114',
  });
  const response = createResponse();
  let nextCalled = false;

  requireAllowedOriginForUnsafeMethods(request, response, (() => {
    nextCalled = true;
  }) as NextFunction);

  assert.equal(nextCalled, true);
  assert.equal(response.statusCode, undefined);
});

test('rejects unsafe requests without an allowed origin', () => {
  withOriginEnv({KOYOMI_ALLOWED_ORIGINS: allowedOrigin}, () => {
    const request = createRequest('DELETE', {
      origin: 'https://evil.example',
    });
    const response = createResponse();
    let nextCalled = false;

    requireAllowedOriginForUnsafeMethods(request, response, (() => {
      nextCalled = true;
    }) as NextFunction);

    assert.equal(nextCalled, false);
    assert.equal(response.statusCode, 403);
    assert.deepEqual(response.body, {error: 'Request origin is not allowed.'});
  });
});

test('allows native bearer requests without a browser origin', () => {
  const request = createRequest('POST', {
    authorization: 'Bearer mobile_token-1',
  });
  const response = createResponse();
  let nextCalled = false;

  requireAllowedOriginForUnsafeMethods(request, response, (() => {
    nextCalled = true;
  }) as NextFunction);

  assert.equal(nextCalled, true);
  assert.equal(response.statusCode, undefined);
});

test('allows public mobile authentication requests without a browser origin', () => {
  const request = createRequest('POST', {}, 'http', '/api/mobile/auth/login');
  const response = createResponse();
  let nextCalled = false;

  requireAllowedOriginForUnsafeMethods(request, response, (() => {
    nextCalled = true;
  }) as NextFunction);

  assert.equal(nextCalled, true);
  assert.equal(response.statusCode, undefined);
});

function createRequest(method: string, headers: Record<string, string>, protocol = 'http', originalUrl = '/') {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );

  return {
    header: (name: string) => normalizedHeaders[name.toLowerCase()],
    method,
    originalUrl,
    protocol,
  } as Request;
}

function createResponse() {
  const response = {
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    statusCode: undefined as number | undefined,
    append(name: string, value: string) {
      this.headers[name] = value;
      return this;
    },
    end() {
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
    setHeader(name: string, value: string) {
      this.headers[name] = value;
      return this;
    },
    status(statusCode: number) {
      this.statusCode = statusCode;
      return this;
    },
  };

  return response as Response & {
    body: unknown;
    headers: Record<string, string>;
    statusCode: number | undefined;
  };
}

function withOriginEnv(env: Record<string, string>, run: () => void) {
  const managedKeys = ['KOYOMI_ALLOWED_HOSTS', 'KOYOMI_ALLOWED_ORIGINS', 'KOYOMI_PUBLIC_ORIGIN'];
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
