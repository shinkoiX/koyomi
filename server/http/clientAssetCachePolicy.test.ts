import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getClientAssetCacheControl,
  immutableClientAssetCacheControl,
  revalidatedClientAssetCacheControl,
} from './clientAssetCachePolicy.js';

test('revalidates the PWA entry resources on every navigation and update check', () => {
  for (const filePath of ['dist/index.html', 'dist/manifest.webmanifest', 'dist/registerSW.js', 'dist/sw.js']) {
    assert.equal(getClientAssetCacheControl(filePath), revalidatedClientAssetCacheControl);
  }
});

test('caches fingerprinted and explicitly versioned assets immutably', () => {
  for (const filePath of [
    'dist/assets/index-DNmJOaOM.js',
    'dist/icons/apple-touch-icon-v3.png',
    'dist/icons/pwa-icon-v3-1024x1024.png',
    'dist/workbox-9c191d2f.js',
  ]) {
    assert.equal(getClientAssetCacheControl(filePath), immutableClientAssetCacheControl);
  }
});

test('does not give immutable caching to unversioned static assets', () => {
  assert.equal(
    getClientAssetCacheControl('dist/icons/pwa-icon-512x512.png'),
    revalidatedClientAssetCacheControl,
  );
});
