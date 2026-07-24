export interface OidcConfig {
  clientId: string;
  clientSecret: string;
  issuer: string;
  postLogoutRedirectUri: string;
  redirectUri: string;
}

export function readOidcConfig(env: NodeJS.ProcessEnv = process.env): OidcConfig {
  const issuer = readRequiredEnvironmentVariable(env, 'KOYOMI_OIDC_ISSUER');
  const clientId = readRequiredEnvironmentVariable(env, 'KOYOMI_OIDC_CLIENT_ID');
  const clientSecret = readRequiredEnvironmentVariable(env, 'KOYOMI_OIDC_CLIENT_SECRET');
  const publicOrigin = readRequiredEnvironmentVariable(env, 'KOYOMI_PUBLIC_ORIGIN');
  const issuerUrl = parseIssuerUrl(issuer, env);
  const publicUrl = parsePublicOrigin(publicOrigin, env);

  return {
    clientId,
    clientSecret,
    issuer: issuerUrl.toString().replace(/\/$/, ''),
    postLogoutRedirectUri: new URL('/', publicUrl).toString(),
    redirectUri: new URL('/api/auth/oidc/callback', publicUrl).toString(),
  };
}

function readRequiredEnvironmentVariable(env: NodeJS.ProcessEnv, name: string) {
  const value = env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is required when KOYOMI_AUTH_MODE=oidc.`);
  }

  return value;
}

function parseIssuerUrl(value: string, env: NodeJS.ProcessEnv) {
  const url = new URL(value);

  if (url.search || url.hash || url.username || url.password) {
    throw new Error('KOYOMI_OIDC_ISSUER must not contain credentials, query, or fragment components.');
  }

  requireProductionHttps(url, 'KOYOMI_OIDC_ISSUER', env);
  url.pathname = url.pathname === '/' ? '/' : url.pathname.replace(/\/+$/, '');
  return url;
}

function parsePublicOrigin(value: string, env: NodeJS.ProcessEnv) {
  const url = new URL(value);

  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('KOYOMI_PUBLIC_ORIGIN must be an origin without a path, credentials, query, or fragment.');
  }

  requireProductionHttps(url, 'KOYOMI_PUBLIC_ORIGIN', env);
  return url;
}

function requireProductionHttps(url: URL, name: string, env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV === 'production' && url.protocol !== 'https:') {
    throw new Error(`${name} must use HTTPS in production.`);
  }
}
