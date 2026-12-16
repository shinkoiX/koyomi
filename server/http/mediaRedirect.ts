import {createHmac, timingSafeEqual} from 'node:crypto';
import type {Request} from 'express';

import {AuthSecretNotConfiguredError, getAuthSecret} from '../auth/authSecrets.js';
import {coverAssetsPublicPath} from '../dataPaths.js';
import {isDirectLocalClientRequest} from './clientAddress.js';

export const defaultMediaRedirectTtlSeconds = 21_600;
export const mediaRedirectExpirationQueryParam = '_exp';
export const mediaRedirectSignatureQueryParam = '_sig';

const mediaRedirectReadOnlyMethods = new Set(['GET', 'HEAD']);
const mediaRedirectCorsMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const mediaRedirectSignatureDomain = 'media-redirect:v1';

const allowlistedMediaRoutePatterns = [
  new RegExp(`^${escapeRegExp(coverAssetsPublicPath)}/.+$`),
  /^\/api\/books\/[^/]+\/manga\/volumes\/[^/]+\/pages\/[^/]+\.webp$/,
  /^\/api\/books\/[^/]+\/manga\/volumes\/[^/]+\/source-pages\/[^/]+$/,
  /^\/api\/books\/[^/]+\/resource$/,
  /^\/api\/books\/[^/]+\/download$/,
  /^\/api\/books\/[^/]+\/manga\/volumes\/[^/]+\/download$/,
];

export interface MediaRedirectConfig {
  redirectHost: string;
  redirectOrigin: string;
  redirectProtocol: 'http:' | 'https:';
  ttlSeconds: number;
}

export type MediaSignatureVerificationResult =
  | {status: 'not_applicable'}
  | {status: 'valid'}
  | {reason: 'expired' | 'malformed_params' | 'missing_secret' | 'signature_mismatch'; status: 'invalid'};

interface ParsedMediaRedirectTarget {
  canonicalPath: string;
  canonicalQuery: string;
  expValues: string[];
  originalEntries: Array<[string, string]>;
  sigValues: string[];
}

export function readMediaRedirectConfig(env: NodeJS.ProcessEnv = process.env): MediaRedirectConfig | null {
  const rawOrigin = env.KOYOMI_MEDIA_REDIRECT_ORIGIN?.trim();

  if (!rawOrigin) {
    return null;
  }

  let parsedOrigin: URL;

  try {
    parsedOrigin = new URL(rawOrigin);
  } catch {
    throw new Error('KOYOMI_MEDIA_REDIRECT_ORIGIN must be a valid HTTP or HTTPS origin URL.');
  }

  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    throw new Error('KOYOMI_MEDIA_REDIRECT_ORIGIN must use the http: or https: protocol.');
  }

  if (
    parsedOrigin.pathname !== '/'
    || parsedOrigin.search
    || parsedOrigin.hash
    || parsedOrigin.username
    || parsedOrigin.password
  ) {
    throw new Error('KOYOMI_MEDIA_REDIRECT_ORIGIN must be an origin without a path, credentials, query, or fragment.');
  }

  return {
    redirectHost: parsedOrigin.host.toLowerCase(),
    redirectOrigin: parsedOrigin.origin.toLowerCase(),
    redirectProtocol: parsedOrigin.protocol,
    ttlSeconds: readMediaRedirectTtlSeconds(env),
  };
}

export function getMediaRedirectSecret(env: NodeJS.ProcessEnv = process.env) {
  const overrideSecret = env.KOYOMI_MEDIA_REDIRECT_SECRET?.trim();
  return overrideSecret || getAuthSecret(env);
}

export function isAllowlistedMediaCorsRequest(method: string, originalUrl: string) {
  return mediaRedirectCorsMethods.has(method.toUpperCase())
    && parseMediaRedirectTarget(originalUrl) !== null;
}

export function isAllowlistedMediaReadRequest(method: string, originalUrl: string) {
  return mediaRedirectReadOnlyMethods.has(method.toUpperCase())
    && parseMediaRedirectTarget(originalUrl) !== null;
}

export function createSignedMediaRedirectUrl(input: {
  config?: MediaRedirectConfig;
  env?: NodeJS.ProcessEnv;
  nowMs?: number;
  originalUrl: string;
}) {
  const env = input.env ?? process.env;
  const config = input.config ?? readMediaRedirectConfig(env);

  if (!config) {
    return null;
  }

  const target = parseMediaRedirectTarget(input.originalUrl);

  if (!target) {
    return null;
  }

  const secret = getMediaRedirectSecret(env);
  const nowSeconds = Math.floor((input.nowMs ?? Date.now()) / 1000);
  const expSeconds = nowSeconds + config.ttlSeconds;
  const signature = computeMediaRedirectSignature({
    canonicalPath: target.canonicalPath,
    canonicalQuery: target.canonicalQuery,
    expSeconds,
    secret,
  });
  const redirectUrl = new URL(target.canonicalPath, config.redirectOrigin);

  for (const [key, value] of target.originalEntries) {
    redirectUrl.searchParams.append(key, value);
  }

  redirectUrl.searchParams.set(mediaRedirectExpirationQueryParam, String(expSeconds));
  redirectUrl.searchParams.set(mediaRedirectSignatureQueryParam, signature);
  return redirectUrl.toString();
}

export function verifySignedMediaRequest(input: {
  config?: MediaRedirectConfig | null;
  env?: NodeJS.ProcessEnv;
  method: string;
  nowMs?: number;
  originalUrl: string;
}): MediaSignatureVerificationResult {
  const env = input.env ?? process.env;
  const config = input.config === undefined ? readMediaRedirectConfig(env) : input.config;

  if (!config || !mediaRedirectReadOnlyMethods.has(input.method.toUpperCase())) {
    return {status: 'not_applicable'};
  }

  const target = parseMediaRedirectTarget(input.originalUrl);

  if (!target) {
    return {status: 'not_applicable'};
  }

  if (target.expValues.length === 0 && target.sigValues.length === 0) {
    return {status: 'not_applicable'};
  }

  if (target.expValues.length !== 1 || target.sigValues.length !== 1) {
    return {reason: 'malformed_params', status: 'invalid'};
  }

  const rawExp = target.expValues[0] ?? '';
  const rawSig = target.sigValues[0] ?? '';

  if (!/^\d+$/.test(rawExp) || !/^[A-Za-z0-9_-]+$/.test(rawSig)) {
    return {reason: 'malformed_params', status: 'invalid'};
  }

  const expSeconds = Number(rawExp);

  if (!Number.isSafeInteger(expSeconds) || expSeconds <= 0) {
    return {reason: 'malformed_params', status: 'invalid'};
  }

  const nowSeconds = Math.floor((input.nowMs ?? Date.now()) / 1000);

  if (expSeconds <= nowSeconds) {
    return {reason: 'expired', status: 'invalid'};
  }

  let secret: string;

  try {
    secret = getMediaRedirectSecret(env);
  } catch (error) {
    if (error instanceof AuthSecretNotConfiguredError) {
      return {reason: 'missing_secret', status: 'invalid'};
    }

    throw error;
  }

  const expectedSignature = computeMediaRedirectSignature({
    canonicalPath: target.canonicalPath,
    canonicalQuery: target.canonicalQuery,
    expSeconds,
    secret,
  });
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
  const providedBuffer = Buffer.from(rawSig, 'utf8');

  if (expectedBuffer.length !== providedBuffer.length || !timingSafeEqual(expectedBuffer, providedBuffer)) {
    return {reason: 'signature_mismatch', status: 'invalid'};
  }

  return {status: 'valid'};
}

export function isMediaRedirectRequestLoop(request: Request, config: MediaRedirectConfig) {
  return isRequestTargetingMediaRedirectHost(request, config) || isDirectLocalClientRequest(request);
}

const signableMediaPayloadKeys = new Set(['cover', 'coverThumbnail', 'covers', 'imageUrl']);

export function signMediaUrlForRequest(
  request: Request,
  mediaUrl: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const config = readMediaRedirectConfig(env);

  if (!config || isMediaRedirectRequestLoop(request, config)) {
    return mediaUrl;
  }

  return createSignedMediaRedirectUrl({
    config,
    env,
    originalUrl: mediaUrl,
  }) ?? mediaUrl;
}

export function signMediaUrlsInPayload<T>(
  request: Request,
  payload: T,
  env: NodeJS.ProcessEnv = process.env,
): T {
  const config = readMediaRedirectConfig(env);

  if (!config || isMediaRedirectRequestLoop(request, config)) {
    return payload;
  }

  return rewriteMediaPayloadValue(payload, config, env) as T;
}

function rewriteMediaPayloadValue(
  value: unknown,
  config: MediaRedirectConfig,
  env: NodeJS.ProcessEnv,
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => rewriteMediaPayloadValue(item, config, env));
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  const record = value as Record<string, unknown>;
  const nextRecord: Record<string, unknown> = {};

  for (const [key, entryValue] of Object.entries(record)) {
    if (key === 'covers' && Array.isArray(entryValue)) {
      nextRecord[key] = entryValue.map((item) => (
        typeof item === 'string'
          ? (createSignedMediaRedirectUrl({config, env, originalUrl: item}) ?? item)
          : item
      ));
      continue;
    }

    if (signableMediaPayloadKeys.has(key) && typeof entryValue === 'string') {
      nextRecord[key] = createSignedMediaRedirectUrl({config, env, originalUrl: entryValue}) ?? entryValue;
      continue;
    }

    nextRecord[key] = rewriteMediaPayloadValue(entryValue, config, env);
  }

  return nextRecord;
}

export function isRequestTargetingMediaRedirectHost(request: Request, config: MediaRedirectConfig) {
  const forwardedProto = normalizeForwardedProtocol(request.header('x-forwarded-proto')) ?? config.redirectProtocol;
  const forwardedPort = normalizeForwardedPort(request.header('x-forwarded-port'));
  const forwardedHost = getFirstHeaderEntry(request.header('x-forwarded-host'));
  const directHost = request.header('host')?.trim() ?? '';

  return (
    matchesRedirectHost(forwardedHost, forwardedProto, config.redirectHost, forwardedPort)
    || matchesRedirectHost(directHost, forwardedProto, config.redirectHost, forwardedHost ? undefined : forwardedPort)
  );
}

function parseMediaRedirectTarget(rawOriginalUrl: string): ParsedMediaRedirectTarget | null {
  if (!rawOriginalUrl.startsWith('/') || rawOriginalUrl.startsWith('//')) {
    return null;
  }

  const rawPathname = rawOriginalUrl.split(/[?#]/, 1)[0] ?? '';

  if (hasUnsafePathnameSyntax(rawPathname)) {
    return null;
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(rawOriginalUrl, 'http://koyomi.local');
  } catch {
    return null;
  }

  const canonicalPath = normalizePathnamePercentEncoding(parsedUrl.pathname);

  if (!allowlistedMediaRoutePatterns.some((pattern) => pattern.test(canonicalPath))) {
    return null;
  }

  const expValues = parsedUrl.searchParams.getAll(mediaRedirectExpirationQueryParam);
  const sigValues = parsedUrl.searchParams.getAll(mediaRedirectSignatureQueryParam);
  const originalEntries: Array<[string, string]> = [];

  for (const [key, value] of parsedUrl.searchParams.entries()) {
    if (key === mediaRedirectExpirationQueryParam || key === mediaRedirectSignatureQueryParam) {
      continue;
    }

    originalEntries.push([key, value]);
  }

  const sortedEntries = [...originalEntries].sort(compareQueryEntries);
  const canonicalQuery = new URLSearchParams(sortedEntries).toString();

  return {
    canonicalPath,
    canonicalQuery,
    expValues,
    originalEntries,
    sigValues,
  };
}

function hasUnsafePathnameSyntax(rawPathname: string) {
  if (
    !rawPathname.startsWith('/')
    || rawPathname.includes('//')
    || rawPathname.includes('\\')
    || /%5c|%00/i.test(rawPathname)
  ) {
    return true;
  }

  const segments = rawPathname.slice(1).split('/');
  const isCoverAssetPath = rawPathname.startsWith(`${coverAssetsPublicPath}/`);

  return segments.some((segment) => {
    if (!segment || segment === '.' || segment === '..') {
      return true;
    }

    try {
      const decodedSegment = decodeURIComponent(segment);

      if (decodedSegment === '.' || decodedSegment === '..' || decodedSegment.includes('\\') || decodedSegment.includes('\0')) {
        return true;
      }

      if (isCoverAssetPath && decodedSegment.split('/').some((part) => !part || part === '.' || part === '..')) {
        return true;
      }

      return false;
    } catch {
      return true;
    }
  });
}

function normalizePathnamePercentEncoding(pathname: string) {
  return pathname.replace(/%[0-9a-f]{2}/gi, (match) => match.toUpperCase());
}

function compareQueryEntries(left: readonly [string, string], right: readonly [string, string]) {
  if (left[0] !== right[0]) {
    return left[0] < right[0] ? -1 : 1;
  }

  if (left[1] !== right[1]) {
    return left[1] < right[1] ? -1 : 1;
  }

  return 0;
}

function computeMediaRedirectSignature(input: {
  canonicalPath: string;
  canonicalQuery: string;
  expSeconds: number;
  secret: string;
}) {
  const payload = [
    mediaRedirectSignatureDomain,
    input.canonicalPath,
    input.canonicalQuery,
    String(input.expSeconds),
  ].join('\n');

  return createHmac('sha256', input.secret).update(payload).digest('base64url');
}

function readMediaRedirectTtlSeconds(env: NodeJS.ProcessEnv) {
  const rawTtl = env.KOYOMI_MEDIA_REDIRECT_TTL_SECONDS?.trim();

  if (!rawTtl) {
    return defaultMediaRedirectTtlSeconds;
  }

  const value = Number(rawTtl);

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error('KOYOMI_MEDIA_REDIRECT_TTL_SECONDS must be a positive safe integer.');
  }

  return value;
}

function matchesRedirectHost(
  rawHost: string,
  protocol: 'http:' | 'https:',
  expectedHost: string,
  fallbackPort?: string,
) {
  const normalizedHost = normalizeHostForProtocol(rawHost, protocol);

  if (!normalizedHost) {
    return false;
  }

  if (normalizedHost === expectedHost) {
    return true;
  }

  if (!fallbackPort) {
    return false;
  }

  try {
    const parsedHost = new URL(`${protocol}//${normalizedHost}`);

    if (parsedHost.port) {
      return false;
    }

    const combinedHost = normalizeHostForProtocol(`${parsedHost.hostname}:${fallbackPort}`, protocol);
    return combinedHost === expectedHost;
  } catch {
    return false;
  }
}

function normalizeHostForProtocol(rawHost: string, protocol: 'http:' | 'https:') {
  const trimmedHost = rawHost.trim().toLowerCase();

  if (!trimmedHost) {
    return '';
  }

  try {
    const parsedUrl = new URL(`${protocol}//${trimmedHost}`);

    if (parsedUrl.username || parsedUrl.password || parsedUrl.pathname !== '/' || parsedUrl.search || parsedUrl.hash) {
      return '';
    }

    return parsedUrl.host.toLowerCase();
  } catch {
    return '';
  }
}

function normalizeForwardedProtocol(value: string | undefined): 'http:' | 'https:' | null {
  const protocol = getFirstHeaderEntry(value).toLowerCase();

  if (protocol === 'http') {
    return 'http:';
  }

  if (protocol === 'https') {
    return 'https:';
  }

  return null;
}

function normalizeForwardedPort(value: string | undefined) {
  const port = getFirstHeaderEntry(value);
  return /^\d{1,5}$/.test(port) ? port : '';
}

function getFirstHeaderEntry(value: string | undefined) {
  return value?.split(',')[0]?.trim() ?? '';
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
