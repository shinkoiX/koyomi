import assert from 'node:assert/strict';
import test from 'node:test';

import type {Location} from 'react-router-dom';

import {
  readStartupReaderRouteState,
  writeStartupRouteState,
} from './startupRouteState';

test('restores the reader book saved by this browser', () => {
  const originalWindow = globalThis.window;
  const hadWindow = 'window' in globalThis;
  const localStorage = createStorage();

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {localStorage},
    writable: true,
  });

  try {
    writeStartupRouteState(createLocation('/read/book-a'));

    assert.deepEqual(readStartupReaderRouteState(), {
      bookId: 'book-a',
      route: 'reader',
    });

    writeStartupRouteState(createLocation('/'));
    assert.equal(readStartupReaderRouteState(), null);
  } finally {
    if (hadWindow) {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
        writable: true,
      });
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
});

function createLocation(pathname: string): Location {
  return {
    hash: '',
    key: 'test',
    pathname,
    search: '',
    state: null,
  } as unknown as Location;
}

function createStorage(): Storage {
  const values = new Map<string, string>();

  return {
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}
