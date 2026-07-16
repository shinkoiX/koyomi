import assert from 'node:assert/strict';
import test from 'node:test';

import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {clearRouteDataCache} from './routeDataCache';
import {settingsGateway} from './settingsGateway';

test('reuses warmed reader settings and updates the cached value after saving', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const hadWindow = 'window' in globalThis;
  let fetchCount = 0;

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: createStorage(),
      sessionStorage: createStorage(),
    },
    writable: true,
  });
  clearRouteDataCache();
  globalThis.fetch = async (_input, init) => {
    fetchCount += 1;
    const settings = init?.body
      ? JSON.parse(String(init.body)) as typeof readerCacheSettingsDefaults
      : readerCacheSettingsDefaults;

    return Response.json(settings);
  };

  try {
    assert.deepEqual(await settingsGateway.getReaderCacheSettings(), readerCacheSettingsDefaults);
    assert.deepEqual(await settingsGateway.getReaderCacheSettings(), readerCacheSettingsDefaults);
    assert.equal(fetchCount, 1);

    const updatedSettings = {
      ...readerCacheSettingsDefaults,
      preloadAheadChapterCount: readerCacheSettingsDefaults.preloadAheadChapterCount + 1,
    };

    await settingsGateway.updateReaderCacheSettings(updatedSettings);
    assert.deepEqual(await settingsGateway.getReaderCacheSettings(), updatedSettings);
    assert.equal(fetchCount, 2);
  } finally {
    clearRouteDataCache();
    globalThis.fetch = originalFetch;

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

function createStorage(): Storage {
  const values = new Map<string, string>();

  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}
