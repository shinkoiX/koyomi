import {matchPath, type Location} from 'react-router-dom';

const startupRouteStorageKey = 'koyomi.startupRoute';

interface StoredStartupRouteState {
  bookId?: string;
  route: 'home' | 'reader';
  updatedAt: string;
}

export interface StartupReaderRouteState {
  bookId: string;
  route: 'reader';
}

export function readStartupReaderRouteState(): StartupReaderRouteState | null {
  const parsedValue = readParsedStartupReaderRouteState();

  if (!parsedValue) {
    return null;
  }

  return {
    bookId: parsedValue.bookId,
    route: 'reader',
  };
}

export function readStartupReaderRouteUpdatedAt(): string | undefined {
  const parsedValue = readParsedStartupReaderRouteState();
  return typeof parsedValue?.updatedAt === 'string' && parsedValue.updatedAt.length > 0
    ? parsedValue.updatedAt
    : undefined;
}

function readParsedStartupReaderRouteState(): StoredStartupRouteState | null {
  const storedValue = window.localStorage.getItem(startupRouteStorageKey);

  if (!storedValue) {
    return null;
  }

  let parsedValue: unknown;

  try {
    parsedValue = JSON.parse(storedValue) as unknown;
  } catch {
    return null;
  }

  return isStartupReaderRouteState(parsedValue) ? parsedValue : null;
}

export function writeStartupRouteState(location: Location) {
  const readerMatch = matchPath({end: true, path: '/read/:bookId'}, location.pathname);
  const bookId = readerMatch?.params.bookId;

  if (bookId) {
    writeStoredStartupRouteState({
      bookId,
      route: 'reader',
      updatedAt: new Date().toISOString(),
    });
    return;
  }

  writeStoredStartupRouteState({
    route: 'home',
    updatedAt: new Date().toISOString(),
  });
}

function writeStoredStartupRouteState(state: StoredStartupRouteState) {
  window.localStorage.setItem(startupRouteStorageKey, JSON.stringify(state));
}

function isStartupReaderRouteState(value: unknown): value is StoredStartupRouteState {
  return (
    typeof value === 'object' &&
    value !== null &&
    'route' in value &&
    value.route === 'reader' &&
    'bookId' in value &&
    typeof value.bookId === 'string' &&
    value.bookId.length > 0
  );
}
