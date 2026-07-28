import assert from 'node:assert/strict';
import test from 'node:test';

import {
  consumeMobileAuthExchange,
  createMobileAuthExchange,
} from './mobileAuthExchangeRepository.js';

test('mobile auth exchange codes are single-use and expire', () => {
  const createdAt = Date.parse('2026-07-28T08:00:00.000Z');
  const code = createMobileAuthExchange('session-token', createdAt);

  assert.equal(consumeMobileAuthExchange(code, createdAt + 1), 'session-token');
  assert.equal(consumeMobileAuthExchange(code, createdAt + 2), null);

  const expiredCode = createMobileAuthExchange('expired-token', createdAt);
  assert.equal(consumeMobileAuthExchange(expiredCode, createdAt + 6 * 60 * 1000), null);
});
