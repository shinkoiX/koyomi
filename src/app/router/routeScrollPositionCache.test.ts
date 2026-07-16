import assert from 'node:assert/strict';
import test from 'node:test';

import {createRouteScrollPositionCache} from './routeScrollPositionCache';

test('restores the latest scroll position for a previously visited route', () => {
  const cache = createRouteScrollPositionCache();

  cache.write('/library', 840);
  cache.write('/favorite', 220);

  assert.equal(cache.read('/library'), 840);
  assert.equal(cache.read('/favorite'), 220);
  assert.equal(cache.read('/settings?tab=theme'), null);
});

test('evicts the least recently used scroll position above the route limit', () => {
  const cache = createRouteScrollPositionCache(2);

  cache.write('/library', 100);
  cache.write('/favorite', 200);
  assert.equal(cache.read('/library'), 100);
  cache.write('/settings', 300);

  assert.equal(cache.read('/favorite'), null);
  assert.equal(cache.read('/library'), 100);
  assert.equal(cache.read('/settings'), 300);
  assert.equal(cache.getEntryCount(), 2);
});
