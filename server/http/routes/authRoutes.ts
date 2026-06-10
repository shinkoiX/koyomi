import type {Express, Request} from 'express';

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
} from '../../auth/authLoginRateLimiter.js';
import {
  AuthSessionStorageNotConfiguredError,
  deleteExpiredAuthSessions,
  findActiveAuthSession,
  revokeAuthSession,
  saveAuthSession,
} from '../../auth/authSessionRepository.js';
import {getRequestLogger} from '../../logger.js';
import {parseAuthLoginInput} from '../authRequestParsers.js';
import {clearAuthSessionCookie, getAuthSessionCookieToken, setAuthSessionCookie} from '../authCookies.js';
import {getRateLimitClientAddress} from '../clientAddress.js';
import {hasValidCsrfToken} from '../csrfMiddleware.js';

export function registerAuthRoutes(app: Express) {
  app.get('/api/auth/session', (request, response) => {
    const token = getAuthSessionCookieToken(request);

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

  app.post('/api/auth/login', (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseAuthLoginInput(request.body);
    const loginAttemptKey = getLoginAttemptKey(request);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      assertAuthLoginAllowed(loginAttemptKey);

      const session = createAuthSession(parsedInput.data);

      deleteExpiredAuthSessions();
      saveAuthSession(session);
      clearFailedAuthLogins(loginAttemptKey);
      setAuthSessionCookie(request, response, session.token, session.expiresAt);
      response.json({session: toAuthSessionRecord(session, session.token)});
    } catch (error) {
      if (error instanceof InvalidAuthCredentialsError) {
        recordFailedAuthLogin(loginAttemptKey);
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

  app.delete('/api/auth/session', (request, response) => {
    const token = getAuthSessionCookieToken(request);

    if (token) {
      deleteExpiredAuthSessions();

      if (findActiveAuthSession(token) && !hasValidCsrfToken(request)) {
        response.status(403).json({error: 'CSRF token is invalid or missing.'});
        return;
      }

      revokeAuthSession(token);
    }

    clearAuthSessionCookie(request, response);
    response.status(204).send();
  });
}

function getLoginAttemptKey(request: Request) {
  return `ip:${getRateLimitClientAddress(request)}`;
}
