import type {NextFunction, Request, Response} from 'express';

import {csrfHeaderName, isMatchingAuthCsrfToken} from '../auth/authCsrf.js';
import {getAuthSessionCookieToken} from './authCookies.js';
import {getBearerAuthToken} from './authToken.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function requireCsrfToken(request: Request, response: Response, next: NextFunction) {
  if (safeMethods.has(request.method.toUpperCase()) || getBearerAuthToken(request)) {
    next();
    return;
  }

  if (!hasValidCsrfToken(request)) {
    response.status(403).json({error: 'CSRF token is invalid or missing.'});
    return;
  }

  next();
}

export function hasValidCsrfToken(request: Request) {
  const authToken = getAuthSessionCookieToken(request);
  const csrfToken = request.header(csrfHeaderName)?.trim() ?? '';

  return Boolean(authToken && csrfToken && isMatchingAuthCsrfToken(authToken, csrfToken));
}
