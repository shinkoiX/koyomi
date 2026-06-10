import {randomBytes} from 'node:crypto';

export interface AuthLoginInput {
  password: string;
  username: string;
}

export interface AuthSessionRecord {
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  signedInAt: string;
  token: string;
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

export function createAuthSession(input: AuthLoginInput, env: NodeJS.ProcessEnv = process.env): AuthSessionRecord {
  const configuredUsername = env.KOYOMI_AUTH_USERNAME?.trim();
  const configuredPassword = env.KOYOMI_AUTH_PASSWORD;

  if (!configuredUsername || !configuredPassword) {
    throw new AuthNotConfiguredError();
  }

  if (input.username.trim() !== configuredUsername || input.password !== configuredPassword) {
    throw new InvalidAuthCredentialsError();
  }

  const signedInAt = new Date().toISOString();
  const expiresAt = new Date(Date.parse(signedInAt) + getSessionTtlMs(env)).toISOString();
  const username = input.username.trim();

  return {
    displayName: username,
    expiresAt,
    issuedAt: signedInAt,
    signedInAt,
    token: createAuthToken(),
    username,
  };
}

export function toAuthSessionRecord(session: {
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  username: string;
}, token: string): AuthSessionRecord {
  return {
    ...session,
    signedInAt: session.issuedAt,
    token,
  };
}

function createAuthToken() {
  return randomBytes(32).toString('base64url');
}

function getSessionTtlMs(env: NodeJS.ProcessEnv) {
  const ttlHours = Number(env.KOYOMI_AUTH_SESSION_TTL_HOURS ?? defaultSessionTtlHours);

  if (!Number.isFinite(ttlHours) || ttlHours <= 0) {
    return defaultSessionTtlHours * 60 * 60 * 1000;
  }

  return ttlHours * 60 * 60 * 1000;
}
