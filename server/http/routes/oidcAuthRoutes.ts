import {timingSafeEqual} from 'node:crypto';
import type {Express, Request} from 'express';

import {createOidcAuthSession} from '../../auth/authService.js';
import {deleteExpiredAuthSessions, saveAuthSession} from '../../auth/authSessionRepository.js';
import type {OidcClient} from '../../auth/oidc/oidcClient.js';
import {
  clearOidcTransactionCookie,
  readOidcTransactionCookie,
  setOidcTransactionCookie,
} from '../../auth/oidc/oidcTransactionCookie.js';
import {getRequestLogger} from '../../logger.js';
import {setAuthSessionCookie} from '../authCookies.js';

const oidcFailureQueryParameter = 'authError';
const oidcFailureQueryValue = 'oidc_failed';

export function registerOidcAuthRoutes(app: Express, oidcClient: OidcClient) {
  app.get('/api/auth/oidc/login', async (request, response) => {
    const requestLogger = getRequestLogger(response);
    const authorization = oidcClient.createAuthorizationValues();
    const transaction = {
      ...authorization,
      createdAt: new Date().toISOString(),
      returnTo: readReturnTo(request.query.returnTo),
    };

    try {
      const authorizationUrl = await oidcClient.createAuthorizationUrl(authorization);
      setOidcTransactionCookie(request, response, transaction);
      response.redirect(authorizationUrl);
    } catch (error) {
      requestLogger.error({err: error}, 'Failed to start OpenID Connect authorization');
      response.status(502).json({error: 'Unified authentication is unavailable.'});
    }
  });

  app.get('/api/auth/oidc/callback', async (request, response) => {
    const requestLogger = getRequestLogger(response);
    const transaction = readOidcTransactionCookie(request);
    clearOidcTransactionCookie(request, response);

    if (!transaction || !isMatchingState(readQueryString(request, 'state'), transaction.state)) {
      response.status(400).json({error: 'The sign-in response could not be verified.'});
      return;
    }

    const code = readQueryString(request, 'code');

    if (!code || readQueryString(request, 'error')) {
      response.redirect(createAuthFailureRedirect(transaction.returnTo));
      return;
    }

    try {
      const claims = await oidcClient.exchangeAuthorizationCode({
        code,
        codeVerifier: transaction.codeVerifier,
        nonce: transaction.nonce,
      });

      if (!claims) {
        response.redirect(createAuthFailureRedirect(transaction.returnTo));
        return;
      }

      const session = createOidcAuthSession({
        displayName: claims.name || claims.preferred_username || claims.email || claims.sub,
        subject: claims.sub,
        username: claims.preferred_username || claims.sub,
      });
      deleteExpiredAuthSessions();
      saveAuthSession(session);
      setAuthSessionCookie(request, response, session.token, session.expiresAt);
      response.redirect(transaction.returnTo);
    } catch (error) {
      requestLogger.error({err: error}, 'Failed to complete OpenID Connect authorization');
      response.redirect(createAuthFailureRedirect(transaction.returnTo));
    }
  });
}

export function readReturnTo(value: unknown) {
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || value.startsWith('//')) {
    return '/';
  }

  const url = new URL(value, 'http://koyomi.local');
  return `${url.pathname}${url.search}${url.hash}`;
}

function createAuthFailureRedirect(returnTo: string) {
  const url = new URL(returnTo, 'http://koyomi.local');
  url.searchParams.set(oidcFailureQueryParameter, oidcFailureQueryValue);
  return `${url.pathname}${url.search}${url.hash}`;
}

function readQueryString(request: Request, key: string) {
  const value = request.query[key];
  return typeof value === 'string' ? value : '';
}

function isMatchingState(input: string, expected: string) {
  const inputBuffer = Buffer.from(input);
  const expectedBuffer = Buffer.from(expected);

  return inputBuffer.length === expectedBuffer.length
    && timingSafeEqual(inputBuffer, expectedBuffer);
}
