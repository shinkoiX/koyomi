import type {Express, Request} from 'express';
import {createHash} from 'node:crypto';

import {getAuthMode} from '../../auth/authMode.js';
import {
  AuthNotConfiguredError,
  createAuthSession,
  InvalidAuthCredentialsError,
  toAuthSessionRecord,
} from '../../auth/authService.js';
import {
  assertAuthLoginAllowed,
  AuthLoginRateLimitError,
  clearFailedAuthLogins,
  recordFailedAuthLogin,
  globalAuthLoginRateLimitKey,
} from '../../auth/authLoginRateLimiter.js';
import {
  AuthSessionStorageNotConfiguredError,
  deleteExpiredAuthSessions,
  findActiveAuthSession,
  revokeAuthSession,
  saveAuthSession,
} from '../../auth/authSessionRepository.js';
import {createOidcClient} from '../../auth/oidc/oidcClient.js';
import {readOidcConfig} from '../../auth/oidc/oidcConfig.js';
import {getRequestLogger} from '../../logger.js';
import {parseAuthLoginInput} from '../authRequestParsers.js';
import {clearAuthSessionCookie, getAuthSessionCookieToken, setAuthSessionCookie} from '../authCookies.js';
import {getRequestAuthToken} from '../authToken.js';
import {getRateLimitClientAddress} from '../clientAddress.js';
import {hasValidCsrfToken} from '../csrfMiddleware.js';
import {registerOidcAuthRoutes} from './oidcAuthRoutes.js';

export function registerAuthRoutes(app: Express) {
  const authMode = getAuthMode();
  const oidcClient = authMode === 'oidc'
    ? createOidcClient(readOidcConfig())
    : null;

  app.get('/api/auth/config', (_request, response) => {
    response.json({mode: authMode});
  });

  app.get('/api/auth/session', (request, response) => {
    const token = getRequestAuthToken(request);

    if (!token) {
      response.status(401).json({error: 'Authentication token is required.'});
      return;
    }

    deleteExpiredAuthSessions();

    const session = findActiveAuthSession(token);

    if (!session) {
      response.status(401).json({error: 'Authentication session is invalid or expired.'});
      return;
    }

    response.json({session: toAuthSessionRecord(session, token)});
  });

  if (oidcClient) {
    registerOidcAuthRoutes(app, oidcClient);
  } else {
    registerLocalLoginRoute(app);
  }

  app.delete('/api/auth/session', async (request, response) => {
    const token = getRequestAuthToken(request);

    if (token) {
      deleteExpiredAuthSessions();

      if (
        findActiveAuthSession(token)
        && token === getAuthSessionCookieToken(request)
        && !hasValidCsrfToken(request)
      ) {
        response.status(403).json({error: 'CSRF token is invalid or missing.'});
        return;
      }

      revokeAuthSession(token);
    }

    clearAuthSessionCookie(request, response);

    if (oidcClient) {
      try {
        response.json({redirectTo: await oidcClient.createEndSessionUrl()});
      } catch (error) {
        getRequestLogger(response).error({err: error}, 'Failed to create OpenID Connect logout URL');
        response.status(204).send();
      }
      return;
    }

    response.status(204).send();
  });
}

function registerLocalLoginRoute(app: Express) {
  app.post('/api/auth/login', (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseAuthLoginInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    const loginAttemptKeys = getLoginAttemptKeys(request, parsedInput.data.username);
    const enforcedLoginAttemptKeys = [...loginAttemptKeys, globalAuthLoginRateLimitKey];

    try {
      assertAuthLoginAllowed(enforcedLoginAttemptKeys);

      const session = createAuthSession(parsedInput.data);

      deleteExpiredAuthSessions();
      saveAuthSession(session);
      clearFailedAuthLogins(loginAttemptKeys);
      setAuthSessionCookie(request, response, session.token, session.expiresAt);
      response.json({session: toAuthSessionRecord(session, session.token)});
    } catch (error) {
      if (error instanceof InvalidAuthCredentialsError) {
        recordFailedAuthLogin(enforcedLoginAttemptKeys);
        response.status(401).json({error: error.message});
        return;
      }

      if (error instanceof AuthLoginRateLimitError) {
        response.status(429).json({error: error.message});
        return;
      }

      if (error instanceof AuthNotConfiguredError || error instanceof AuthSessionStorageNotConfiguredError) {
        requestLogger.error('Authentication is not configured');
        response.status(503).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to create auth session');
      response.status(500).json({error: 'Failed to sign in.'});
    }
  });
}

export function getLoginAttemptKeys(request: Request, username: string) {
  const accountIdentity = createHash('sha256').update(username.toLocaleLowerCase('en-US')).digest('hex');

  return [
    `ip:${getRateLimitClientAddress(request)}`,
    `account:${accountIdentity}`,
  ];
}
