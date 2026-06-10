import {loadDotEnvFile} from '../env.js';

export class AuthSecretNotConfiguredError extends Error {
  constructor() {
    super('Authentication secret is not configured.');
    this.name = 'AuthSecretNotConfiguredError';
  }
}

export function getAuthSecret(env: NodeJS.ProcessEnv = process.env) {
  if (env === process.env) {
    loadDotEnvFile();
  }

  const secret = env.KOYOMI_SECRET_KEY?.trim();

  if (!secret) {
    throw new AuthSecretNotConfiguredError();
  }

  return secret;
}
