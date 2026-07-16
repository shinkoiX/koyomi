import assert from 'node:assert/strict';
import test from 'node:test';
import type {Request} from 'express';

import {getRateLimitClientAddress} from './clientAddress.js';

test('uses Cloudflare connecting IP for rate limit identity', () => {
  withTrustedProxies('172.18.0.0/16', () => {
    const request = createRequest({
      'cf-connecting-ip': '203.0.113.10',
      'x-forwarded-for': '198.51.100.25, 172.70.0.10',
    }, '172.18.0.2');

    assert.equal(getRateLimitClientAddress(request), '203.0.113.10');
  });
});

test('uses forwarded client IP before reverse proxy addresses', () => {
  withTrustedProxies('172.18.0.0/16', () => {
    const request = createRequest({
      'x-forwarded-for': '198.51.100.25, 172.70.0.10, 172.18.0.2',
    }, '172.18.0.2');

    assert.equal(getRateLimitClientAddress(request), '198.51.100.25');
  });
});

test('ignores forwarded client address headers from direct public clients', () => {
  const request = createRequest({
    'cf-connecting-ip': '198.51.100.25',
    'x-forwarded-for': '198.51.100.25, 172.70.0.10',
  }, '203.0.113.50');

  assert.equal(getRateLimitClientAddress(request), '203.0.113.50');
});

test('falls back to real IP and socket remote address when forwarded headers are absent', () => {
  withTrustedProxies('172.18.0.0/16', () => {
    assert.equal(getRateLimitClientAddress(createRequest({
      'x-real-ip': '198.51.100.30',
    }, '172.18.0.2')), '198.51.100.30');
  });

  assert.equal(getRateLimitClientAddress(createRequest({}, '::ffff:127.0.0.1')), '127.0.0.1');
});

test('ignores invalid client address headers', () => {
  withTrustedProxies('172.18.0.2', () => {
    const request = createRequest({
      'cf-connecting-ip': 'not-an-ip',
      'x-forwarded-for': 'unknown, also-not-an-ip',
      'x-real-ip': '198.51.100.30',
    }, '172.18.0.2');

    assert.equal(getRateLimitClientAddress(request), '198.51.100.30');
  });
});

test('ignores forwarded headers from unconfigured private network clients', () => {
  withTrustedProxies('', () => {
    const request = createRequest({'x-forwarded-for': '198.51.100.25'}, '172.18.0.2');
    assert.equal(getRateLimitClientAddress(request), '172.18.0.2');
  });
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

function withTrustedProxies(value: string, callback: () => void) {
  const previousValue = process.env.KOYOMI_TRUSTED_PROXIES;
  process.env.KOYOMI_TRUSTED_PROXIES = value;

  try {
    callback();
  } finally {
    if (previousValue === undefined) {
      delete process.env.KOYOMI_TRUSTED_PROXIES;
    } else {
      process.env.KOYOMI_TRUSTED_PROXIES = previousValue;
    }
  }
}
