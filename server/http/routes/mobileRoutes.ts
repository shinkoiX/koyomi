import type {Express} from 'express';

import {getAuthMode} from '../../auth/authMode.js';
import {
  createMobileAuthExchange,
  consumeMobileAuthExchange,
} from '../../auth/mobileAuthExchangeRepository.js';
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
  globalAuthLoginRateLimitKey,
  recordFailedAuthLogin,
} from '../../auth/authLoginRateLimiter.js';
import {
  AuthSessionStorageNotConfiguredError,
  deleteExpiredAuthSessions,
  findActiveAuthSession,
  saveAuthSession,
} from '../../auth/authSessionRepository.js';
import {getRequestLogger} from '../../logger.js';
import {parseAuthLoginInput} from '../authRequestParsers.js';
import {getAuthSessionCookieToken} from '../authCookies.js';
import {getLoginAttemptKeys} from './authRoutes.js';

const mobileCallbackUrl = 'koyomi://auth';
const supportedProtocolVersion = 1;

export function registerMobileRoutes(app: Express) {
  app.get('/api/mobile/compatibility', (_request, response) => {
    const authMode = getAuthMode();
    response.json({
      authMode,
      capabilities: [
        'catalog-snapshot-v1',
        'epub-online-v1',
        'manga-online-v1',
        'mobile-bearer-session-v1',
        ...(authMode === 'oidc' ? ['oidc-mobile-exchange-v1'] : []),
      ],
      minimumClientProtocolVersion: supportedProtocolVersion,
      protocolVersion: supportedProtocolVersion,
      serverTime: new Date().toISOString(),
    });
  });

  app.post('/api/mobile/auth/login', (request, response) => {
    if (getAuthMode() !== 'local') {
      response.status(404).json({error: 'Local authentication is not enabled.'});
      return;
    }
    const parsedInput = parseAuthLoginInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      const loginAttemptKeys = getLoginAttemptKeys(request, parsedInput.data.username);
      const enforcedLoginAttemptKeys = [...loginAttemptKeys, globalAuthLoginRateLimitKey];
      assertAuthLoginAllowed(enforcedLoginAttemptKeys);
      const session = createAuthSession(parsedInput.data);
      deleteExpiredAuthSessions();
      saveAuthSession(session);
      clearFailedAuthLogins(loginAttemptKeys);
      response.json({
        accessToken: session.token,
        session: toAuthSessionRecord(session, session.token),
      });
    } catch (error) {
      if (error instanceof InvalidAuthCredentialsError) {
        const loginAttemptKeys = getLoginAttemptKeys(request, parsedInput.data.username);
        recordFailedAuthLogin([...loginAttemptKeys, globalAuthLoginRateLimitKey]);
        response.status(401).json({error: error.message});
        return;
      }

      if (error instanceof AuthLoginRateLimitError) {
        response.status(429).json({error: error.message});
        return;
      }

      if (error instanceof AuthNotConfiguredError || error instanceof AuthSessionStorageNotConfiguredError) {
        response.status(503).json({error: error.message});
        return;
      }

      getRequestLogger(response).error({err: error}, 'Failed to create mobile auth session');
      response.status(500).json({error: 'Failed to sign in.'});
    }
  });

  app.get('/api/mobile/auth/oidc/complete', (request, response) => {
    if (getAuthMode() !== 'oidc') {
      response.status(404).json({error: 'Unified authentication is not enabled.'});
      return;
    }

    const token = getAuthSessionCookieToken(request);
    deleteExpiredAuthSessions();

    if (!token || !findActiveAuthSession(token)) {
      response.redirect(`${mobileCallbackUrl}?error=oidc_failed`);
      return;
    }

    const code = createMobileAuthExchange(token);
    response.redirect(`${mobileCallbackUrl}?code=${encodeURIComponent(code)}`);
  });

  app.post('/api/mobile/auth/oidc/exchange', (request, response) => {
    const code = typeof request.body?.code === 'string' ? request.body.code.trim() : '';
    const token = code ? consumeMobileAuthExchange(code) : null;

    if (!token) {
      response.status(400).json({error: 'The mobile sign-in code is invalid or expired.'});
      return;
    }

    deleteExpiredAuthSessions();
    const session = findActiveAuthSession(token);

    if (!session) {
      response.status(401).json({error: 'Authentication session is invalid or expired.'});
      return;
    }

    response.json({
      accessToken: token,
      session: toAuthSessionRecord(session, token),
    });
  });
}
