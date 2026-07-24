import {randomBytes, timingSafeEqual} from 'node:crypto';

import {createAuthCsrfToken} from './authCsrf.js';
import {verifyAuthPasswordHash} from './authPasswordHash.js';
import {AuthSecretNotConfiguredError} from './authSecrets.js';

export interface AuthLoginInput {
  password: string;
  username: string;
}

export interface AuthSessionRecord {
  csrfToken: string;
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  signedInAt: string;
  username: string;
}

export interface CreatedAuthSession extends AuthSessionRecord {
  token: string;
}

export interface OidcAuthIdentity {
  displayName: string;
  subject: string;
  username: string;
}

export class AuthNotConfiguredError extends Error {
  constructor() {
    super('Authentication credentials are not configured.');
    this.name = 'AuthNotConfiguredError';
  }
}

export class InvalidAuthCredentialsError extends Error {
  constructor() {
    super('Invalid username or password.');
    this.name = 'InvalidAuthCredentialsError';
  }
}

const defaultSessionTtlHours = 168;

export function createAuthSession(input: AuthLoginInput, env: NodeJS.ProcessEnv = process.env): CreatedAuthSession {
  const configuredUsername = env.KOYOMI_AUTH_USERNAME?.trim();
  const configuredPasswordHash = env.KOYOMI_AUTH_PASSWORD_HASH?.trim();
  const configuredPassword = env.KOYOMI_AUTH_PASSWORD;

  if (!configuredUsername || (!configuredPasswordHash && !configuredPassword)) {
    throw new AuthNotConfiguredError();
  }

  const usernameMatches = isMatchingSecret(input.username.trim(), configuredUsername);
  const passwordMatches = isMatchingPassword(input.password, configuredPasswordHash, configuredPassword);

  if (!usernameMatches || !passwordMatches) {
    throw new InvalidAuthCredentialsError();
  }

  const username = input.username.trim();

  return issueAuthSession({
    displayName: username,
    username,
  }, env);
}

export function createOidcAuthSession(
  identity: OidcAuthIdentity,
  env: NodeJS.ProcessEnv = process.env,
): CreatedAuthSession {
  return issueAuthSession({
    displayName: identity.displayName,
    username: identity.username || identity.subject,
  }, env);
}

export function toAuthSessionRecord(session: {
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  username: string;
}, token: string, env: NodeJS.ProcessEnv = process.env): AuthSessionRecord {
  return {
    csrfToken: createAuthCsrfToken(token, env),
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    issuedAt: session.issuedAt,
    signedInAt: session.issuedAt,
    username: session.username,
  };
}

function createAuthToken() {
  return randomBytes(32).toString('base64url');
}

function issueAuthSession(
  identity: {
    displayName: string;
    username: string;
  },
  env: NodeJS.ProcessEnv,
): CreatedAuthSession {
  const signedInAt = new Date().toISOString();
  const expiresAt = new Date(Date.parse(signedInAt) + getSessionTtlMs(env)).toISOString();
  const token = createAuthToken();

  return {
    csrfToken: createSessionCsrfToken(token, env),
    displayName: identity.displayName,
    expiresAt,
    issuedAt: signedInAt,
    signedInAt,
    token,
    username: identity.username,
  };
}

function createSessionCsrfToken(token: string, env: NodeJS.ProcessEnv) {
  try {
    return createAuthCsrfToken(token, env);
  } catch (error) {
    if (error instanceof AuthSecretNotConfiguredError) {
      throw new AuthNotConfiguredError();
    }

    throw error;
  }
}

function isMatchingPassword(password: string, configuredPasswordHash: string | undefined, configuredPassword: string | undefined) {
  if (configuredPasswordHash) {
    try {
      return verifyAuthPasswordHash(password, configuredPasswordHash);
    } catch {
      throw new AuthNotConfiguredError();
    }
  }

  return configuredPassword ? isMatchingSecret(password, configuredPassword) : false;
}

function isMatchingSecret(inputValue: string, configuredValue: string) {
  const inputBuffer = Buffer.from(inputValue);
  const configuredBuffer = Buffer.from(configuredValue);

  if (inputBuffer.length !== configuredBuffer.length) {
    return false;
  }

  return timingSafeEqual(inputBuffer, configuredBuffer);
}

function getSessionTtlMs(env: NodeJS.ProcessEnv) {
  const ttlHours = Number(env.KOYOMI_AUTH_SESSION_TTL_HOURS ?? defaultSessionTtlHours);

  if (!Number.isFinite(ttlHours) || ttlHours <= 0) {
    return defaultSessionTtlHours * 60 * 60 * 1000;
  }

  return ttlHours * 60 * 60 * 1000;
}
