import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isHomeRouteReadyForPostLoadWork,
  shouldStartCatalogPrefetch,
} from './homeRoutePrefetchPolicy';

test('allows post-load work only after the current home refresh is usable', () => {
  const readyState = {
    hasData: true,
    hasError: false,
    isLoading: false,
    loadedRefreshVersion: 3,
    refreshVersion: 3,
  };

  assert.equal(isHomeRouteReadyForPostLoadWork(readyState), true);
  assert.equal(
    isHomeRouteReadyForPostLoadWork({...readyState, hasData: false}),
    false,
  );
  assert.equal(
    isHomeRouteReadyForPostLoadWork({...readyState, isLoading: true}),
    false,
  );
  assert.equal(
    isHomeRouteReadyForPostLoadWork({...readyState, hasError: true}),
    false,
  );
  assert.equal(
    isHomeRouteReadyForPostLoadWork({...readyState, loadedRefreshVersion: 2}),
    false,
  );
});

test('protects data-saving and slow connections from background catalog prefetch', () => {
  assert.equal(shouldStartCatalogPrefetch({
    effectiveType: '4g',
    isHomeReady: true,
    saveData: false,
  }), true);
  assert.equal(shouldStartCatalogPrefetch({
    effectiveType: '4g',
    isHomeReady: false,
    saveData: false,
  }), false);
  assert.equal(shouldStartCatalogPrefetch({
    effectiveType: '4g',
    isHomeReady: true,
    saveData: true,
  }), false);
  assert.equal(shouldStartCatalogPrefetch({
    effectiveType: '2g',
    isHomeReady: true,
    saveData: false,
  }), false);
});
