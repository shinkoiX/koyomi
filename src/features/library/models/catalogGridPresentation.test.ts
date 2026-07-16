import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAnimatedCatalogGridItemLimit,
  getCatalogGridItemPresentation,
} from './catalogGridPresentation';

test('animates only the bounded first-screen catalog window', () => {
  const animatedItemLimit = getAnimatedCatalogGridItemLimit();

  assert.equal(getCatalogGridItemPresentation(0).shouldAnimate, true);
  assert.equal(getCatalogGridItemPresentation(animatedItemLimit - 1).shouldAnimate, true);
  assert.equal(getCatalogGridItemPresentation(animatedItemLimit).shouldAnimate, false);
  assert.equal(getCatalogGridItemPresentation(500).animationDelaySeconds, 0);
});

test('keeps catalog animation delays below one quarter second', () => {
  const animatedItemLimit = getAnimatedCatalogGridItemLimit();
  const lastAnimatedItem = getCatalogGridItemPresentation(animatedItemLimit - 1);

  assert.ok(lastAnimatedItem.animationDelaySeconds < 0.25);
});
