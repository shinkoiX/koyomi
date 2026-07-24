import assert from 'node:assert/strict';
import test from 'node:test';

import {readOidcConfig} from './oidcConfig.js';

test('builds OIDC callback URLs from the public origin', () => {
  assert.deepEqual(readOidcConfig({
    KOYOMI_OIDC_CLIENT_ID: 'koyomi-test',
    KOYOMI_OIDC_CLIENT_SECRET: 'client-secret',
    KOYOMI_OIDC_ISSUER: 'https://auth.example.test/',
    KOYOMI_PUBLIC_ORIGIN: 'https://app.example.test',
  }), {
    clientId: 'koyomi-test',
    clientSecret: 'client-secret',
    issuer: 'https://auth.example.test',
    postLogoutRedirectUri: 'https://app.example.test/',
    redirectUri: 'https://app.example.test/api/auth/oidc/callback',
  });
});

test('requires complete OIDC configuration', () => {
  assert.throws(
    () => readOidcConfig({
      KOYOMI_OIDC_CLIENT_ID: 'koyomi-test',
      KOYOMI_OIDC_ISSUER: 'https://auth.example.test',
      KOYOMI_PUBLIC_ORIGIN: 'https://app.example.test',
    }),
    /KOYOMI_OIDC_CLIENT_SECRET is required/,
  );
});

test('requires HTTPS OIDC origins in production', () => {
  assert.throws(
    () => readOidcConfig({
      KOYOMI_OIDC_CLIENT_ID: 'koyomi-test',
      KOYOMI_OIDC_CLIENT_SECRET: 'client-secret',
      KOYOMI_OIDC_ISSUER: 'http://auth.example.test',
      KOYOMI_PUBLIC_ORIGIN: 'https://app.example.test',
      NODE_ENV: 'production',
    }),
    /KOYOMI_OIDC_ISSUER must use HTTPS/,
  );
});
