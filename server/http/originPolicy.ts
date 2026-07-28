import type {NextFunction, Request, Response} from 'express';

const corsAllowedMethods = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const corsAllowedHeaders = 'Content-Type, X-Koyomi-CSRF';
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function applyAllowedOriginHeaders(request: Request, response: Response, next: NextFunction) {
  const requestOrigin = getRequestOrigin(request);

  if (requestOrigin && isAllowedOrigin(request, requestOrigin)) {
    response.setHeader('Access-Control-Allow-Origin', requestOrigin);
    response.setHeader('Access-Control-Allow-Credentials', 'true');
    response.setHeader('Access-Control-Allow-Headers', corsAllowedHeaders);
    response.setHeader('Access-Control-Allow-Methods', corsAllowedMethods);
    response.append('Vary', 'Origin');
  }

  if (request.method.toUpperCase() === 'OPTIONS') {
    response.status(requestOrigin && isAllowedOrigin(request, requestOrigin) ? 204 : 403).end();
    return;
  }

  next();
}

export function requireAllowedOriginForUnsafeMethods(request: Request, response: Response, next: NextFunction) {
  if (
    safeMethods.has(request.method.toUpperCase())
    || hasBearerAuthorization(request)
    || request.originalUrl.startsWith('/api/mobile/auth/')
  ) {
    next();
    return;
  }

  const requestOrigin = getRequestOrigin(request);

  if (!requestOrigin || !isAllowedOrigin(request, requestOrigin)) {
    response.status(403).json({error: 'Request origin is not allowed.'});
    return;
  }

  next();
}

function hasBearerAuthorization(request: Request) {
  return /^Bearer [A-Za-z0-9_-]+$/i.test(request.header('authorization')?.trim() ?? '');
}

function isAllowedOrigin(request: Request, requestOrigin: string) {
  const normalizedRequestOrigin = normalizeOrigin(requestOrigin);

  if (!normalizedRequestOrigin) {
    return false;
  }

  if (normalizedRequestOrigin === getSameOrigin(request)) {
    return true;
  }

  const allowedConfig = getAllowedOriginConfig();

  if (allowedConfig.origins.has(normalizedRequestOrigin)) {
    return true;
  }

  const host = new URL(normalizedRequestOrigin).host.toLowerCase();
  return allowedConfig.hosts.has(host) || allowedConfig.hosts.has(host.split(':')[0] ?? host);
}

function getAllowedOriginConfig() {
  const origins = new Set<string>();
  const hosts = new Set<string>();
  const configuredOrigins = splitEnvList(process.env.KOYOMI_ALLOWED_ORIGINS);
  const configuredHosts = splitEnvList(process.env.KOYOMI_ALLOWED_HOSTS);
  const publicOrigin = process.env.KOYOMI_PUBLIC_ORIGIN?.trim();
  const originEntries = configuredOrigins.length > 0 ? configuredOrigins : [publicOrigin ?? ''].filter(Boolean);

  for (const entry of originEntries) {
    if (entry.includes('://')) {
      const normalizedOrigin = normalizeOrigin(entry);

      if (normalizedOrigin) {
        origins.add(normalizedOrigin);
      }
      continue;
    }

    hosts.add(entry.toLowerCase());
  }

  for (const entry of configuredHosts) {
    hosts.add(entry.toLowerCase());
  }

  return {hosts, origins};
}

function getSameOrigin(request: Request) {
  const host = getForwardedHost(request);
  const proto = getForwardedProto(request);
  return host ? `${proto}://${host.toLowerCase()}` : '';
}

function getRequestOrigin(request: Request) {
  return request.header('origin')?.trim() ?? '';
}

function getForwardedHost(request: Request) {
  return request.header('x-forwarded-host')?.split(',')[0]?.trim() || request.header('host')?.trim() || '';
}

function getForwardedProto(request: Request) {
  return request.header('x-forwarded-proto')?.split(',')[0]?.trim() || request.protocol;
}

function normalizeOrigin(value: string) {
  try {
    return new URL(value).origin.toLowerCase();
  } catch {
    return '';
  }
}

function splitEnvList(value: string | undefined) {
  return value?.split(',').map((entry) => entry.trim()).filter(Boolean) ?? [];
}
