import type {NextFunction, Request, Response} from 'express';

import {
  deleteExpiredAuthSessions,
  findActiveAuthSession,
} from '../auth/authSessionRepository.js';
import {getRequestAuthToken} from './authToken.js';
import {isMediaRedirectVerified} from './mediaRedirectMiddleware.js';

export function requireAuthSession(request: Request, response: Response, next: NextFunction) {
  if (isMediaRedirectVerified(response)) {
    next();
    return;
  }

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

  response.locals.authSession = session;
  response.locals.authSessionToken = token;
  next();
}
