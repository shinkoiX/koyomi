import assert from 'node:assert/strict';
import test from 'node:test';
import type {Request} from 'express';

import {
  getRateLimitClientAddress,
  isDirectLocalClientRequest,
  isLocalOrPrivateIpAddress,
} from './clientAddress.js';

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

test('identifies loopback and private LAN IP addresses for direct client checks', () => {
  assert.equal(isLocalOrPrivateIpAddress('127.0.0.1'), true);
  assert.equal(isLocalOrPrivateIpAddress('::1'), true);
  assert.equal(isLocalOrPrivateIpAddress('::ffff:192.168.1.10'), true);
  assert.equal(isLocalOrPrivateIpAddress('100.64.10.2'), true);
  assert.equal(isLocalOrPrivateIpAddress('fd12:3456::1'), true);
  assert.equal(isLocalOrPrivateIpAddress('203.0.113.10'), false);
  assert.equal(isLocalOrPrivateIpAddress('unknown'), false);

  withTrustedProxies('172.18.0.0/16', () => {
    assert.equal(
      isDirectLocalClientRequest(createRequest({'x-forwarded-for': '203.0.113.10'}, '172.18.0.2')),
      false,
    );
    assert.equal(
      isDirectLocalClientRequest(createRequest({'x-forwarded-for': '192.168.1.50'}, '172.18.0.2')),
      true,
    );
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
