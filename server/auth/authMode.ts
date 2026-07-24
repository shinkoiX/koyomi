export type AuthMode = 'local' | 'oidc';

export function getAuthMode(env: NodeJS.ProcessEnv = process.env): AuthMode {
  const configuredMode = env.KOYOMI_AUTH_MODE?.trim().toLowerCase() || 'local';

  if (configuredMode !== 'local' && configuredMode !== 'oidc') {
    throw new Error('KOYOMI_AUTH_MODE must be either local or oidc.');
  }

  return configuredMode;
}
