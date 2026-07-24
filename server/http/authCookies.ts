import type {Request, Response} from 'express';

import {readRequestCookie, serializeCookie, shouldUseSecureCookie} from './cookieUtils.js';

const defaultAuthSessionCookieName = 'koyomi_session';

export function getAuthSessionCookieToken(request: Request) {
  return readRequestCookie(request, getAuthSessionCookieName());
}

export function setAuthSessionCookie(request: Request, response: Response, token: string, expiresAt: string) {
  response.append('Set-Cookie', serializeCookie(getAuthSessionCookieName(), token, {
    expires: new Date(expiresAt),
    httpOnly: true,
    maxAge: Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)),
    path: '/',
    sameSite: 'Lax',
    secure: shouldUseSecureCookie(request),
    domain: process.env.KOYOMI_AUTH_COOKIE_DOMAIN?.trim(),
  }));
}

export function clearAuthSessionCookie(request: Request, response: Response) {
  response.append('Set-Cookie', serializeCookie(getAuthSessionCookieName(), '', {
    expires: new Date(0),
    httpOnly: true,
    maxAge: 0,
    path: '/',
    sameSite: 'Lax',
    secure: shouldUseSecureCookie(request),
    domain: process.env.KOYOMI_AUTH_COOKIE_DOMAIN?.trim(),
  }));
}

function getAuthSessionCookieName() {
  return process.env.KOYOMI_AUTH_COOKIE_NAME?.trim() || defaultAuthSessionCookieName;
}
