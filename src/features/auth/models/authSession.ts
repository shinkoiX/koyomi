export interface AuthSession {
  csrfToken: string;
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  signedInAt: string;
  username: string;
}

const authSessionStorageKey = 'koyomi.authSession';

export function readAuthSession(): AuthSession | null {
  window.localStorage.removeItem(authSessionStorageKey);

  const storedValue = window.sessionStorage.getItem(authSessionStorageKey);

  if (!storedValue) {
    return null;
  }

  try {
    const session = JSON.parse(storedValue) as unknown;

    if (isAuthSession(session)) {
      return session;
    }
  } catch {
    // localStorage is user-controlled and can contain stale or malformed data.
  }

  clearAuthSession();
  return null;
}

export function saveAuthSession(session: AuthSession) {
  window.sessionStorage.setItem(authSessionStorageKey, JSON.stringify(session));
}

export function clearAuthSession() {
  window.localStorage.removeItem(authSessionStorageKey);
  window.sessionStorage.removeItem(authSessionStorageKey);
}

export function getCsrfHeader(): {'X-Koyomi-CSRF': string} | undefined {
  const session = readAuthSession();

  return session ? {'X-Koyomi-CSRF': session.csrfToken} : undefined;
}

export function toAuthenticatedEventSourceUrl(path: string) {
  return path;
}

export function toAuthenticatedReaderResourceHtml(html: string) {
  return html;
}

export function toDisplayName(username: string) {
  return username || 'Reader';
}

function isAuthSession(value: unknown): value is AuthSession {
  return (
    typeof value === 'object' &&
    value !== null &&
    'csrfToken' in value &&
    'displayName' in value &&
    'expiresAt' in value &&
    'issuedAt' in value &&
    'signedInAt' in value &&
    'username' in value &&
    typeof value.csrfToken === 'string' &&
    typeof value.displayName === 'string' &&
    typeof value.expiresAt === 'string' &&
    typeof value.issuedAt === 'string' &&
    typeof value.signedInAt === 'string' &&
    typeof value.username === 'string' &&
    value.csrfToken.length > 0 &&
    value.username.length > 0
  );
}
