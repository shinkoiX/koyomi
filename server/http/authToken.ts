import type {Request} from 'express';

import {getAuthSessionCookieToken} from './authCookies.js';

export function getBearerAuthToken(request: Request) {
  const authorization = request.header('authorization')?.trim() ?? '';
  const match = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(authorization);
  return match?.[1] ?? '';
}

export function getRequestAuthToken(request: Request) {
  return getBearerAuthToken(request) || getAuthSessionCookieToken(request);
}
