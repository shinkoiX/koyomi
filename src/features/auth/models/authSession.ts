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

export function getAuthHeader(): {Authorization: string} | undefined {
  const session = readAuthSession();

  return session ? {Authorization: `Bearer ${session.token}`} : undefined;
}

export function toAuthenticatedEventSourceUrl(path: string) {
  return toAuthenticatedApiUrl(path);
}

export function toAuthenticatedReaderResourceHtml(html: string) {
  const session = readAuthSession();

  if (!session) {
    return html;
  }

  const template = document.createElement('template');
  template.innerHTML = html;

  for (const image of template.content.querySelectorAll('img[src^="/api/books/"][src*="/resource"]')) {
    const source = image.getAttribute('src');

    if (source) {
      image.setAttribute('src', toAuthenticatedApiUrl(source, session.token));
    }
  }

  return template.innerHTML;
}

function toAuthenticatedApiUrl(path: string, token?: string) {
  const authToken = token ?? readAuthSession()?.token;

  if (!authToken) {
    return path;
  }

  const url = new URL(path, window.location.origin);
  url.searchParams.set('authToken', authToken);
  return `${url.pathname}${url.search}${url.hash}`;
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
