import assert from 'node:assert/strict';
import test from 'node:test';

import {koyomiPwaManifest} from './appManifest';
import {brandAssetVersion} from './brandAssets';

test('defines an installable standalone manifest with adaptive icons', () => {
  assert.equal(koyomiPwaManifest.id, '/');
  assert.equal(koyomiPwaManifest.scope, '/');
  assert.equal(koyomiPwaManifest.start_url, '/');
  assert.equal(koyomiPwaManifest.display, 'standalone');

  const icons = koyomiPwaManifest.icons;

  for (const size of ['192x192', '512x512', '1024x1024']) {
    assert.ok(icons.some((icon) => icon.sizes === size && icon.purpose === 'any'));
    assert.ok(icons.some((icon) => icon.sizes === size && icon.purpose === 'maskable'));
  }

  assert.ok(icons.every((icon) => icon.src.includes(`-${brandAssetVersion}-`)));
});
