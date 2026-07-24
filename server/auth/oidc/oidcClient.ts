import {createHash, randomBytes} from 'node:crypto';

import {validateIdToken, type OidcIdTokenClaims} from './idTokenValidator.js';
import type {OidcConfig} from './oidcConfig.js';

const oidcScopes = ['openid', 'profile', 'email'];

interface OidcDiscovery {
  authorizationEndpoint: string;
  endSessionEndpoint: string;
  issuer: string;
  jwksUri: string;
  tokenEndpoint: string;
}

export interface OidcAuthorizationValues {
  codeVerifier: string;
  nonce: string;
  state: string;
}

export interface OidcClient {
  createAuthorizationUrl(values: OidcAuthorizationValues): Promise<string>;
  createAuthorizationValues(): OidcAuthorizationValues;
  createEndSessionUrl(): Promise<string>;
  exchangeAuthorizationCode(input: {
    code: string;
    codeVerifier: string;
    nonce: string;
  }): Promise<OidcIdTokenClaims | null>;
}

export function createOidcClient(
  config: OidcConfig,
  fetchImplementation: typeof fetch = fetch,
): OidcClient {
  let discoveryPromise: Promise<OidcDiscovery> | null = null;

  async function getDiscovery() {
    discoveryPromise ??= fetchDiscovery(config, fetchImplementation)
      .catch((error) => {
        discoveryPromise = null;
        throw error;
      });
    return discoveryPromise;
  }

  return {
    async createAuthorizationUrl(values) {
      const discovery = await getDiscovery();
      const url = new URL(discovery.authorizationEndpoint);
      url.search = new URLSearchParams({
        client_id: config.clientId,
        code_challenge: createS256Challenge(values.codeVerifier),
        code_challenge_method: 'S256',
        nonce: values.nonce,
        redirect_uri: config.redirectUri,
        response_type: 'code',
        scope: oidcScopes.join(' '),
        state: values.state,
      }).toString();
      return url.toString();
    },

    createAuthorizationValues() {
      return {
        codeVerifier: randomBytes(32).toString('base64url'),
        nonce: randomBytes(32).toString('base64url'),
        state: randomBytes(32).toString('base64url'),
      };
    },

    async createEndSessionUrl() {
      const discovery = await getDiscovery();
      const url = new URL(discovery.endSessionEndpoint);
      url.searchParams.set('client_id', config.clientId);
      url.searchParams.set('post_logout_redirect_uri', config.postLogoutRedirectUri);
      url.searchParams.set('state', randomBytes(24).toString('base64url'));
      return url.toString();
    },

    async exchangeAuthorizationCode(input) {
      const discovery = await getDiscovery();
      const response = await fetchImplementation(discovery.tokenEndpoint, {
        body: new URLSearchParams({
          code: input.code,
          code_verifier: input.codeVerifier,
          grant_type: 'authorization_code',
          redirect_uri: config.redirectUri,
        }),
        headers: {
          Authorization: createBasicAuthorization(config.clientId, config.clientSecret),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        method: 'POST',
      });

      if (!response.ok) {
        return null;
      }

      const tokenResponse = await response.json();

      if (!isTokenResponse(tokenResponse)) {
        return null;
      }

      return validateIdToken(tokenResponse.id_token, {
        clientId: config.clientId,
        issuer: config.issuer,
        jwksUri: discovery.jwksUri,
        nonce: input.nonce,
      }, fetchImplementation);
    },
  };
}

async function fetchDiscovery(config: OidcConfig, fetchImplementation: typeof fetch) {
  const response = await fetchImplementation(`${config.issuer}/.well-known/openid-configuration`, {
    headers: {Accept: 'application/json'},
  });

  if (!response.ok) {
    throw new Error('Unable to load OpenID Connect discovery.');
  }

  const value = await response.json();

  if (!isRecord(value) || value.issuer !== config.issuer) {
    throw new Error('OpenID Connect issuer mismatch.');
  }

  return {
    authorizationEndpoint: readIssuerEndpoint(value, 'authorization_endpoint', config.issuer),
    endSessionEndpoint: readIssuerEndpoint(value, 'end_session_endpoint', config.issuer),
    issuer: config.issuer,
    jwksUri: readIssuerEndpoint(value, 'jwks_uri', config.issuer),
    tokenEndpoint: readIssuerEndpoint(value, 'token_endpoint', config.issuer),
  } satisfies OidcDiscovery;
}

function readIssuerEndpoint(value: Record<string, any>, key: string, issuer: string) {
  const endpoint = value[key];

  if (typeof endpoint !== 'string') {
    throw new Error(`OpenID Connect discovery is missing ${key}.`);
  }

  const endpointUrl = new URL(endpoint);
  const issuerUrl = new URL(issuer);

  if (endpointUrl.origin !== issuerUrl.origin) {
    throw new Error(`OpenID Connect ${key} must use the configured issuer origin.`);
  }

  return endpointUrl.toString();
}

function createBasicAuthorization(clientId: string, clientSecret: string) {
  const credentials = `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`;
  return `Basic ${Buffer.from(credentials).toString('base64')}`;
}

function createS256Challenge(codeVerifier: string) {
  return createHash('sha256').update(codeVerifier).digest('base64url');
}

function isTokenResponse(value: unknown): value is {id_token: string} {
  return isRecord(value) && typeof value.id_token === 'string';
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null;
}
