import {createHmac, timingSafeEqual} from 'node:crypto';

import {getAuthSecret} from './authSecrets.js';

export const csrfHeaderName = 'x-koyomi-csrf';

export function createAuthCsrfToken(authToken: string, env: NodeJS.ProcessEnv = process.env) {
  return createHmac('sha256', getAuthSecret(env)).update(`csrf:${authToken}`).digest('base64url');
}

export function isMatchingAuthCsrfToken(authToken: string, csrfToken: string, env: NodeJS.ProcessEnv = process.env) {
  const expectedToken = createAuthCsrfToken(authToken, env);
  const expectedBuffer = Buffer.from(expectedToken);
  const inputBuffer = Buffer.from(csrfToken);

  if (expectedBuffer.length !== inputBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, inputBuffer);
}
