import type {Request, Response} from 'express';

const defaultAuthSessionCookieName = 'koyomi_session';

export function getAuthSessionCookieToken(request: Request) {
  return parseCookieHeader(request.header('cookie'))[getAuthSessionCookieName()] ?? '';
}

export function setAuthSessionCookie(request: Request, response: Response, token: string, expiresAt: string) {
  response.append('Set-Cookie', serializeCookie(getAuthSessionCookieName(), token, {
    expires: new Date(expiresAt),
    httpOnly: true,
    maxAge: Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)),
    path: '/',
    sameSite: 'Lax',
    secure: shouldUseSecureCookie(request),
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
  }));
}

function getAuthSessionCookieName() {
  return process.env.KOYOMI_AUTH_COOKIE_NAME?.trim() || defaultAuthSessionCookieName;
}

function parseCookieHeader(cookieHeader: string | undefined) {
  const cookies: Record<string, string> = {};

  for (const cookiePart of cookieHeader?.split(';') ?? []) {
    const separatorIndex = cookiePart.indexOf('=');

    if (separatorIndex === -1) {
      continue;
    }

    const key = cookiePart.slice(0, separatorIndex).trim();
    const value = cookiePart.slice(separatorIndex + 1).trim();

    if (key) {
      cookies[key] = decodeCookieValue(value);
    }
  }

  return cookies;
}

function decodeCookieValue(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function serializeCookie(name: string, value: string, options: {
  expires: Date;
  httpOnly: boolean;
  maxAge: number;
  path: string;
  sameSite: 'Lax';
  secure: boolean;
}) {
  const cookieParts = [
    `${name}=${encodeURIComponent(value)}`,
    `Max-Age=${options.maxAge}`,
    `Expires=${options.expires.toUTCString()}`,
    `Path=${options.path}`,
    `SameSite=${options.sameSite}`,
  ];

  const cookieDomain = process.env.KOYOMI_AUTH_COOKIE_DOMAIN?.trim();

  if (cookieDomain) {
    cookieParts.push(`Domain=${cookieDomain}`);
  }

  if (options.httpOnly) {
    cookieParts.push('HttpOnly');
  }

  if (options.secure) {
    cookieParts.push('Secure');
  }

  return cookieParts.join('; ');
}

function shouldUseSecureCookie(request: Request) {
  const configuredValue = process.env.KOYOMI_AUTH_COOKIE_SECURE?.trim().toLowerCase();

  if (configuredValue) {
    return ['1', 'true', 'yes', 'on'].includes(configuredValue);
  }

  return getForwardedProto(request) === 'https' || process.env.KOYOMI_PUBLIC_ORIGIN?.startsWith('https://') === true;
}

function getForwardedProto(request: Request) {
  const forwardedProto = request.header('x-forwarded-proto')?.split(',')[0]?.trim();
  return forwardedProto || request.protocol;
}
