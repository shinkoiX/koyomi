import assert from 'node:assert/strict';
import {
  createSign,
  generateKeyPairSync,
  type JsonWebKey,
} from 'node:crypto';
import test from 'node:test';

import {createOidcClient} from './oidcClient.js';
import type {OidcConfig} from './oidcConfig.js';

const config: OidcConfig = {
  clientId: 'koyomi-test',
  clientSecret: 'client-secret',
  issuer: 'https://auth.example.test',
  postLogoutRedirectUri: 'https://app.example.test/',
  redirectUri: 'https://app.example.test/api/auth/oidc/callback',
};

test('creates PKCE authorization and RP-initiated logout URLs from discovery', async () => {
  const requests: Array<{input: string; init?: RequestInit}> = [];
  const client = createOidcClient(config, createFetchMock(requests, 'nonce-value'));
  const authorizationUrl = new URL(await client.createAuthorizationUrl({
    codeVerifier: 'verifier-value',
    nonce: 'nonce-value',
    state: 'state-value',
  }));

  assert.equal(authorizationUrl.origin, config.issuer);
  assert.equal(authorizationUrl.searchParams.get('client_id'), config.clientId);
  assert.equal(authorizationUrl.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(authorizationUrl.searchParams.get('nonce'), 'nonce-value');
  assert.equal(authorizationUrl.searchParams.get('redirect_uri'), config.redirectUri);
  assert.equal(authorizationUrl.searchParams.get('scope'), 'openid profile email');
  assert.equal(authorizationUrl.searchParams.get('state'), 'state-value');
  assert.notEqual(authorizationUrl.searchParams.get('code_challenge'), 'verifier-value');

  const logoutUrl = new URL(await client.createEndSessionUrl());

  assert.equal(logoutUrl.pathname, '/api/oauth/logout');
  assert.equal(logoutUrl.searchParams.get('client_id'), config.clientId);
  assert.equal(logoutUrl.searchParams.get('post_logout_redirect_uri'), config.postLogoutRedirectUri);
  assert.ok(logoutUrl.searchParams.get('state'));
  assert.equal(requests.filter(({input}) => input.endsWith('/.well-known/openid-configuration')).length, 1);
});

test('exchanges an authorization code and validates the returned ID Token', async () => {
  const requests: Array<{input: string; init?: RequestInit}> = [];
  const client = createOidcClient(config, createFetchMock(requests, 'nonce-value'));
  const claims = await client.exchangeAuthorizationCode({
    code: 'authorization-code',
    codeVerifier: 'verifier-value',
    nonce: 'nonce-value',
  });

  assert.equal(claims?.sub, 'user-id');
  assert.equal(claims?.preferred_username, 'reader');

  const tokenRequest = requests.find(({input}) => input.endsWith('/api/oauth/token'));
  assert.ok(tokenRequest);
  assert.match(String(tokenRequest.init?.headers && new Headers(tokenRequest.init.headers).get('Authorization')), /^Basic /);
  assert.equal(
    (tokenRequest.init?.body as URLSearchParams).get('redirect_uri'),
    config.redirectUri,
  );
});

test('rejects an ID Token that is not bound to the authorization nonce', async () => {
  const client = createOidcClient(config, createFetchMock([], 'expected-nonce'));

  assert.equal(await client.exchangeAuthorizationCode({
    code: 'authorization-code',
    codeVerifier: 'verifier-value',
    nonce: 'different-nonce',
  }), null);
});

function createFetchMock(
  requests: Array<{input: string; init?: RequestInit}>,
  nonce: string,
): typeof fetch {
  const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  const publicJwk = publicKey.export({format: 'jwk'}) as JsonWebKey;
  const idToken = signIdToken(privateKey, {
    aud: config.clientId,
    auth_time: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 900,
    iat: Math.floor(Date.now() / 1000),
    iss: config.issuer,
    name: 'Reader',
    nonce,
    preferred_username: 'reader',
    sub: 'user-id',
  });

  return (async (input: string | URL | Request, init?: RequestInit) => {
    const inputUrl = input.toString();
    requests.push({input: inputUrl, init});

    if (inputUrl.endsWith('/.well-known/openid-configuration')) {
      return Response.json({
        authorization_endpoint: `${config.issuer}/`,
        end_session_endpoint: `${config.issuer}/api/oauth/logout`,
        issuer: config.issuer,
        jwks_uri: `${config.issuer}/.well-known/jwks.json`,
        token_endpoint: `${config.issuer}/api/oauth/token`,
      });
    }

    if (inputUrl.endsWith('/api/oauth/token')) {
      return Response.json({id_token: idToken});
    }

    if (inputUrl.endsWith('/.well-known/jwks.json')) {
      return Response.json({
        keys: [{...publicJwk, alg: 'RS256', kid: 'test-key', use: 'sig'}],
      });
    }

    return new Response(null, {status: 404});
  }) as typeof fetch;
}

function signIdToken(
  privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'],
  claims: Record<string, unknown>,
) {
  const encodedHeader = Buffer.from(JSON.stringify({
    alg: 'RS256',
    kid: 'test-key',
    typ: 'JWT',
  })).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${encodedHeader}.${encodedPayload}`);
  signer.end();
  const signature = signer.sign(privateKey).toString('base64url');
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}
