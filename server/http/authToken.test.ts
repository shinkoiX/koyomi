import assert from 'node:assert/strict';
import test from 'node:test';
import type {Request} from 'express';

import {getBearerAuthToken, getRequestAuthToken} from './authToken.js';

test('reads native bearer sessions without weakening cookie sessions', () => {
  const bearerRequest = requestWithHeaders({authorization: 'Bearer mobile_token-1'});
  const invalidRequest = requestWithHeaders({authorization: 'Basic mobile_token-1'});

  assert.equal(getBearerAuthToken(bearerRequest), 'mobile_token-1');
  assert.equal(getRequestAuthToken(bearerRequest), 'mobile_token-1');
  assert.equal(getBearerAuthToken(invalidRequest), '');
});

function requestWithHeaders(headers: Record<string, string>) {
  return {
    header(name: string) {
      return headers[name.toLowerCase()];
    },
    headers: {},
  } as Request;
}
