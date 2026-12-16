import assert from 'node:assert/strict';
import test from 'node:test';
import type {Request} from 'express';

import {AuthSecretNotConfiguredError} from '../auth/authSecrets.js';
import {
  createSignedMediaRedirectUrl,
  defaultMediaRedirectTtlSeconds,
  isAllowlistedMediaReadRequest,
  isMediaRedirectRequestLoop,
  readMediaRedirectConfig,
  verifySignedMediaRequest,
} from './mediaRedirect.js';

const testSecret = 'media-redirect-unit-test-secret';
const testRedirectOrigin = 'https://media.example.com:8443';

test('disables media redirect when KOYOMI_MEDIA_REDIRECT_ORIGIN is empty or unset', () => {
  assert.equal(readMediaRedirectConfig({}), null);
  assert.equal(readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: '   '}), null);
});

test('reads normalized origin and default or configured TTL', () => {
  assert.deepEqual(
    readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: 'HTTPS://Media.Example.COM:8443/'}),
    {
      redirectHost: 'media.example.com:8443',
      redirectOrigin: 'https://media.example.com:8443',
      redirectProtocol: 'https:',
      ttlSeconds: defaultMediaRedirectTtlSeconds,
    },
  );

  assert.deepEqual(
    readMediaRedirectConfig({
      KOYOMI_MEDIA_REDIRECT_ORIGIN: 'https://media.example.com',
      KOYOMI_MEDIA_REDIRECT_TTL_SECONDS: '300',
    }),
    {
      redirectHost: 'media.example.com',
      redirectOrigin: 'https://media.example.com',
      redirectProtocol: 'https:',
      ttlSeconds: 300,
    },
  );
});

test('rejects malformed media redirect origin or TTL configuration', () => {
  assert.throws(
    () => readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: 'not-a-url'}),
    /valid HTTP or HTTPS origin/,
  );
  assert.throws(
    () => readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: 'ftp://media.example.com'}),
    /http: or https:/,
  );
  assert.throws(
    () => readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: 'https://media.example.com/subpath'}),
    /without a path/,
  );
  assert.throws(
    () => readMediaRedirectConfig({
      KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin,
      KOYOMI_MEDIA_REDIRECT_TTL_SECONDS: '0',
    }),
    /positive safe integer/,
  );
  assert.throws(
    () => readMediaRedirectConfig({
      KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin,
      KOYOMI_MEDIA_REDIRECT_TTL_SECONDS: '12.5',
    }),
    /positive safe integer/,
  );
});

test('recognizes only read-only large media routes and rejects traversal or non-media APIs', () => {
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/assets/covers/abc.thumb.webp'), true);
  assert.equal(isAllowlistedMediaReadRequest('HEAD', '/api/assets/covers/abc.thumb.webp'), true);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/books/book-1/manga/volumes/vol-1/pages/0.webp?v=1'), true);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/books/book-1/resource?path=images%2F1.jpg&v=2'), true);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/books/book%2F1/download'), true);
  assert.equal(isAllowlistedMediaReadRequest('HEAD', '/api/books/book-1/manga/volumes/vol-1/download'), true);

  assert.equal(isAllowlistedMediaReadRequest('POST', '/api/books/book-1/resource?path=images%2F1.jpg'), false);
  assert.equal(isAllowlistedMediaReadRequest('DELETE', '/api/books/book-1/download'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/assets/covers/'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/assets/covers/../secret.txt'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/assets/covers/%2e%2e/secret.txt'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/assets/covers/sub%2F..%2Fsecret.txt'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '//api/assets/covers/abc.jpg'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/books/book-1/../settings/translation'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/catalog'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/shelves/shelf-1/covers'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/shelves/shelf-1/collections/col-1/covers'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/books/book-1'), false);
  assert.equal(isAllowlistedMediaReadRequest('GET', '/api/settings/translation'), false);
});

test('signs and verifies canonical path, reordered query parameters, and secret override', () => {
  const env = {
    KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin,
    KOYOMI_MEDIA_REDIRECT_SECRET: 'media-override-secret',
    KOYOMI_MEDIA_REDIRECT_TTL_SECONDS: '120',
    KOYOMI_SECRET_KEY: testSecret,
  };
  const nowMs = 1_700_000_000_000;
  const signedUrl = createSignedMediaRedirectUrl({
    env,
    nowMs,
    originalUrl: '/api/books/book-1/resource?v=rev1&path=images%2Fscene%201.jpeg',
  });

  assert.ok(signedUrl);
  const parsed = new URL(signedUrl);
  assert.equal(parsed.origin, testRedirectOrigin);
  assert.equal(parsed.pathname, '/api/books/book-1/resource');
  assert.equal(parsed.searchParams.get('_exp'), String(1_700_000_000 + 120));

  const reorderedPathAndQuery = `/api/books/book-1/resource?path=images%2fscene%201.jpeg&v=rev1&_sig=${parsed.searchParams.get('_sig')}&_exp=${parsed.searchParams.get('_exp')}`;

  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs: nowMs + 119_000,
      originalUrl: reorderedPathAndQuery,
    }),
    {status: 'valid'},
  );
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'HEAD',
      nowMs: nowMs + 119_000,
      originalUrl: `${parsed.pathname}${parsed.search}`,
    }),
    {status: 'valid'},
  );

  // Signing with KOYOMI_SECRET_KEY alone fails verification against override secret
  assert.deepEqual(
    verifySignedMediaRequest({
      env: {
        KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin,
        KOYOMI_SECRET_KEY: testSecret,
      },
      method: 'GET',
      nowMs,
      originalUrl: `${parsed.pathname}${parsed.search}`,
    }),
    {reason: 'signature_mismatch', status: 'invalid'},
  );
});

test('rejects expired, tampered, duplicate, or missing signatures and stays inactive when disabled', () => {
  const env = {
    KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin,
    KOYOMI_MEDIA_REDIRECT_TTL_SECONDS: '60',
    KOYOMI_SECRET_KEY: testSecret,
  };
  const nowMs = 1_700_000_000_000;
  const signedUrl = createSignedMediaRedirectUrl({
    env,
    nowMs,
    originalUrl: '/api/books/book-1/manga/volumes/vol-1/pages/0.webp?pageLayout=single&pageTurnDirection=rightToLeft&v=fp1',
  });

  assert.ok(signedUrl);
  const parsed = new URL(signedUrl);
  const signedPathAndQuery = `${parsed.pathname}${parsed.search}`;

  // Disabled config treats signed URL as not_applicable (no auth bypass)
  assert.deepEqual(
    verifySignedMediaRequest({
      env: {KOYOMI_SECRET_KEY: testSecret},
      method: 'GET',
      nowMs,
      originalUrl: signedPathAndQuery,
    }),
    {status: 'not_applicable'},
  );

  // Expired at exact exp timestamp and after
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs: nowMs + 60_000,
      originalUrl: signedPathAndQuery,
    }),
    {reason: 'expired', status: 'invalid'},
  );

  // Tampered path
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `/api/books/book-2/manga/volumes/vol-1/pages/0.webp${parsed.search}`,
    }),
    {reason: 'signature_mismatch', status: 'invalid'},
  );

  // Tampered query parameter
  const tamperedQuery = new URL(signedUrl);
  tamperedQuery.searchParams.set('pageLayout', 'double');
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `${tamperedQuery.pathname}${tamperedQuery.search}`,
    }),
    {reason: 'signature_mismatch', status: 'invalid'},
  );

  // Added unexpected parameter
  const addedParam = new URL(signedUrl);
  addedParam.searchParams.set('extra', '1');
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `${addedParam.pathname}${addedParam.search}`,
    }),
    {reason: 'signature_mismatch', status: 'invalid'},
  );

  // Tampered expiration
  const tamperedExp = new URL(signedUrl);
  tamperedExp.searchParams.set('_exp', String(1_700_000_000 + 999));
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `${tamperedExp.pathname}${tamperedExp.search}`,
    }),
    {reason: 'signature_mismatch', status: 'invalid'},
  );

  // Duplicate _exp parameter
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `${signedPathAndQuery}&_exp=9999999999`,
    }),
    {reason: 'malformed_params', status: 'invalid'},
  );

  // Missing _sig parameter when _exp is supplied
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `${parsed.pathname}?_exp=${parsed.searchParams.get('_exp')}`,
    }),
    {reason: 'malformed_params', status: 'invalid'},
  );

  // Non-allowlisted route ignores signatures
  assert.deepEqual(
    verifySignedMediaRequest({
      env,
      method: 'GET',
      nowMs,
      originalUrl: `/api/settings/translation?_exp=${parsed.searchParams.get('_exp')}&_sig=${parsed.searchParams.get('_sig')}`,
    }),
    {status: 'not_applicable'},
  );
});

test('fails closed when no signing secret is configured', () => {
  assert.throws(
    () => createSignedMediaRedirectUrl({
      env: {KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin},
      originalUrl: '/api/assets/covers/cover.jpg',
    }),
    AuthSecretNotConfiguredError,
  );

  assert.deepEqual(
    verifySignedMediaRequest({
      env: {KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin},
      method: 'GET',
      nowMs: 1_700_000_000_000,
      originalUrl: '/api/assets/covers/cover.jpg?_exp=1700000100&_sig=fakeSignature',
    }),
    {reason: 'missing_secret', status: 'invalid'},
  );
});

test('detects media host loops and direct LAN/loopback client access', () => {
  const config = readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: testRedirectOrigin})!;
  const defaultPortConfig = readMediaRedirectConfig({KOYOMI_MEDIA_REDIRECT_ORIGIN: 'https://media.example.com'})!;

  assert.equal(
    isMediaRedirectRequestLoop(
      createRequest({host: 'media.example.com:8443'}, '203.0.113.10'),
      config,
    ),
    true,
  );
  assert.equal(
    isMediaRedirectRequestLoop(
      createRequest({'x-forwarded-host': 'media.example.com:8443, edge.internal'}, '203.0.113.10'),
      config,
    ),
    true,
  );
  assert.equal(
    isMediaRedirectRequestLoop(
      createRequest({'x-forwarded-host': 'media.example.com', 'x-forwarded-port': '8443'}, '203.0.113.10'),
      config,
    ),
    true,
  );
  assert.equal(
    isMediaRedirectRequestLoop(
      createRequest({host: 'media.example.com:443'}, '203.0.113.10'),
      defaultPortConfig,
    ),
    true,
  );

  // Same hostname but different port should still redirect
  assert.equal(
    isMediaRedirectRequestLoop(
      createRequest({host: 'media.example.com'}, '203.0.113.10'),
      config,
    ),
    false,
  );

  // Direct loopback and LAN IP requests should never redirect
  for (const localIp of ['127.0.0.1', '::1', '::ffff:192.168.1.25', '10.1.2.3', '172.18.0.5', '100.64.0.2', 'fd00::1']) {
    assert.equal(
      isMediaRedirectRequestLoop(
        createRequest({host: 'koyomi.example.com'}, localIp),
        config,
      ),
      true,
    );
  }

  // Proxied public IP behind trusted proxy on main domain should redirect
  const previousTrustedProxies = process.env.KOYOMI_TRUSTED_PROXIES;
  process.env.KOYOMI_TRUSTED_PROXIES = '127.0.0.1';

  try {
    assert.equal(
      isMediaRedirectRequestLoop(
        createRequest({host: 'koyomi.example.com', 'x-forwarded-for': '203.0.113.10'}, '127.0.0.1'),
        config,
      ),
      false,
    );
    assert.equal(
      isMediaRedirectRequestLoop(
        createRequest({host: 'koyomi.example.com', 'x-forwarded-for': '192.168.1.50'}, '127.0.0.1'),
        config,
      ),
      true,
    );
  } finally {
    if (previousTrustedProxies === undefined) {
      delete process.env.KOYOMI_TRUSTED_PROXIES;
    } else {
      process.env.KOYOMI_TRUSTED_PROXIES = previousTrustedProxies;
    }
  }
});

function createRequest(headers: Record<string, string>, remoteAddress: string) {
  const normalizedHeaders = new Map(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );

  return {
    header(name: string) {
      return normalizedHeaders.get(name.toLowerCase());
    },
    socket: {
      remoteAddress,
    },
  } as Request;
}
