export interface AuthSession {
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  signedInAt: string;
  token: string;
  username: string;
}

const authSessionStorageKey = 'koyomi.authSession';

export function readAuthSession(): AuthSession | null {
  const storedValue = window.localStorage.getItem(authSessionStorageKey);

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
  window.localStorage.setItem(authSessionStorageKey, JSON.stringify(session));
}

export function clearAuthSession() {
  window.localStorage.removeItem(authSessionStorageKey);
}

export function toDisplayName(username: string) {
  return username || 'Reader';
}

function isAuthSession(value: unknown): value is AuthSession {
  return (
    typeof value === 'object' &&
    value !== null &&
    'displayName' in value &&
    'expiresAt' in value &&
    'issuedAt' in value &&
    'signedInAt' in value &&
    'token' in value &&
    'username' in value &&
    typeof value.displayName === 'string' &&
    typeof value.expiresAt === 'string' &&
    typeof value.issuedAt === 'string' &&
    typeof value.signedInAt === 'string' &&
    typeof value.token === 'string' &&
    typeof value.username === 'string' &&
    value.token.length > 0 &&
    value.username.length > 0
  );
}
