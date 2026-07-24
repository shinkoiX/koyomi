import type {Request} from 'express';

export interface CookieOptions {
  domain?: string;
  expires: Date;
  httpOnly: boolean;
  maxAge: number;
  path: string;
  sameSite: 'Lax';
  secure: boolean;
}

export function readRequestCookie(request: Request, name: string) {
  return parseCookieHeader(request.header('cookie'))[name] ?? '';
}

export function serializeCookie(name: string, value: string, options: CookieOptions) {
  const cookieParts = [
    `${name}=${encodeURIComponent(value)}`,
    `Max-Age=${options.maxAge}`,
    `Expires=${options.expires.toUTCString()}`,
    `Path=${options.path}`,
    `SameSite=${options.sameSite}`,
  ];

  if (options.domain) {
    cookieParts.push(`Domain=${options.domain}`);
  }

  if (options.httpOnly) {
    cookieParts.push('HttpOnly');
  }

  if (options.secure) {
    cookieParts.push('Secure');
  }

  return cookieParts.join('; ');
}

export function shouldUseSecureCookie(request: Request) {
  const configuredValue = process.env.KOYOMI_AUTH_COOKIE_SECURE?.trim().toLowerCase();

  if (configuredValue) {
    return ['1', 'true', 'yes', 'on'].includes(configuredValue);
  }

  return getForwardedProto(request) === 'https'
    || process.env.KOYOMI_PUBLIC_ORIGIN?.startsWith('https://') === true;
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

function getForwardedProto(request: Request) {
  const forwardedProto = request.header('x-forwarded-proto')?.split(',')[0]?.trim();
  return forwardedProto || request.protocol;
}
