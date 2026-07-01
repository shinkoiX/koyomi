import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampMangaPageZoomScale,
  clampMangaPageZoomState,
  getMangaPageZoomPercent,
  getMangaPageZoomPercentLabel,
  getMangaPageZoomStyle,
  mangaPageZoomIdentity,
  panMangaPageZoom,
  snapMangaPageZoomScale,
  zoomMangaPageAt,
  type MangaPageZoomBounds,
  type MangaPageZoomPoint,
  type MangaPageZoomState,
} from './mangaPageZoom';

test('clamps manga page zoom scale', () => {
  assert.equal(clampMangaPageZoomScale(0.5), 1);
  assert.equal(clampMangaPageZoomScale(1.02), 1.02);
  assert.equal(clampMangaPageZoomScale(2.5), 2.5);
  assert.equal(clampMangaPageZoomScale(8), 4);
});

test('snaps manga page zoom back to identity near 100% only while shrinking', () => {
  assert.equal(snapMangaPageZoomScale(1, 1.02), 1.02);
  assert.equal(snapMangaPageZoomScale(1.2, 1.02), 1);
  assert.equal(snapMangaPageZoomScale(1.2, 1.021), 1.021);
  assert.deepEqual(zoomMangaPageAt({offsetX: -10, offsetY: -20, scale: 1.2}, createBounds(), {x: 500, y: 500}, 1.01), {
    offsetX: 0,
    offsetY: 0,
    scale: 1,
  });
  assert.equal(zoomMangaPageAt(mangaPageZoomIdentity, createBounds(), {x: 500, y: 500}, 1.01).scale, 1.01);
});

test('formats manga page zoom percent', () => {
  assert.equal(getMangaPageZoomPercent(1), 100);
  assert.equal(getMangaPageZoomPercent(1.02), 102);
  assert.equal(getMangaPageZoomPercent(1.456), 146);
  assert.equal(getMangaPageZoomPercent(8), 400);
  assert.equal(getMangaPageZoomPercentLabel(1.456), '146%');
});

test('keeps the anchored content point stable while zooming', () => {
  const bounds = createBounds();
  const anchor = {x: 320, y: 420};
  const zoomedState = zoomMangaPageAt(mangaPageZoomIdentity, bounds, anchor, 2);

  assert.equal(getContentPoint(bounds, mangaPageZoomIdentity, anchor).x, getContentPoint(bounds, zoomedState, anchor).x);
  assert.equal(getContentPoint(bounds, mangaPageZoomIdentity, anchor).y, getContentPoint(bounds, zoomedState, anchor).y);
});

test('clamps panning when zoomed content is larger than the viewport', () => {
  const bounds = createBounds();

  assert.deepEqual(
    panMangaPageZoom({offsetX: 0, offsetY: 0, scale: 2}, bounds, 999, 999),
    {offsetX: -100, offsetY: -100, scale: 2},
  );
  assert.deepEqual(
    panMangaPageZoom({offsetX: 0, offsetY: 0, scale: 2}, bounds, -999, -999),
    {offsetX: -700, offsetY: -700, scale: 2},
  );
});

test('centers zoomed content when it is smaller than the viewport', () => {
  const bounds = createBounds({
    contentHeight: 200,
    contentLeft: 400,
    contentTop: 400,
    contentWidth: 200,
  });

  assert.deepEqual(
    panMangaPageZoom({offsetX: 0, offsetY: 0, scale: 2}, bounds, 80, -40),
    {offsetX: -100, offsetY: -100, scale: 2},
  );
});

test('resets identity scale and emits no transform style', () => {
  assert.deepEqual(clampMangaPageZoomState({offsetX: 20, offsetY: 20, scale: 1}, createBounds()), mangaPageZoomIdentity);
  assert.deepEqual(getMangaPageZoomStyle(mangaPageZoomIdentity), {});
});

function createBounds(overrides: Partial<MangaPageZoomBounds> = {}): MangaPageZoomBounds {
  return {
    contentHeight: 800,
    contentLeft: 100,
    contentTop: 100,
    contentWidth: 800,
    viewportHeight: 1000,
    viewportWidth: 1000,
    ...overrides,
  };
}

function getContentPoint(
  bounds: MangaPageZoomBounds,
  state: MangaPageZoomState,
  anchor: MangaPageZoomPoint,
) {
  return {
    x: (anchor.x - bounds.contentLeft - state.offsetX) / state.scale,
    y: (anchor.y - bounds.contentTop - state.offsetY) / state.scale,
  };
}
