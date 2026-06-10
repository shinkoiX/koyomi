import type {Express} from 'express';

import {
  AuthNotConfiguredError,
  createAuthSession,
  InvalidAuthCredentialsError,
  toAuthSessionRecord,
} from '../../auth/authService.js';
import {
  deleteExpiredAuthSessions,
  findActiveAuthSession,
  revokeAuthSession,
  saveAuthSession,
} from '../../auth/authSessionRepository.js';
import {getRequestLogger} from '../../logger.js';
import {parseAuthLoginInput} from '../authRequestParsers.js';

export function registerAuthRoutes(app: Express) {
  app.get('/api/auth/session', (request, response) => {
    const token = getBearerToken(request.header('authorization'));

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

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      const session = createAuthSession(parsedInput.data);

      deleteExpiredAuthSessions();
      saveAuthSession(session);
      response.json({session});
    } catch (error) {
      if (error instanceof InvalidAuthCredentialsError) {
        response.status(401).json({error: error.message});
        return;
      }

      if (error instanceof AuthNotConfiguredError) {
        requestLogger.error('Authentication credentials are not configured');
        response.status(503).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to create auth session');
      response.status(500).json({error: 'Failed to sign in.'});
    }
  });

  app.delete('/api/auth/session', (request, response) => {
    const token = getBearerToken(request.header('authorization'));

    if (token) {
      revokeAuthSession(token);
    }

    response.status(204).send();
  });
}

function getBearerToken(authorizationHeader: string | undefined) {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    return '';
  }

  return authorizationHeader.slice('Bearer '.length).trim();
}
