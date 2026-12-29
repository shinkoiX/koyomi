import assert from 'node:assert/strict';
import test from 'node:test';

import {resolveReaderFullscreenRequestTarget} from './readerFullscreen';
import {resolveReaderPortalContainer} from './useReaderPortalContainer';

test('requests fullscreen on the document root so body portals remain visible', () => {
  const readerElement = {requestFullscreen: () => Promise.resolve()} as unknown as HTMLElement;
  const rootElement = {requestFullscreen: () => Promise.resolve()} as unknown as HTMLElement;

  assert.equal(resolveReaderFullscreenRequestTarget(readerElement, rootElement), rootElement);
  assert.equal(resolveReaderFullscreenRequestTarget(readerElement, null), readerElement);
  assert.equal(resolveReaderFullscreenRequestTarget(null, rootElement), null);
});

test('portals stay in body when document root is fullscreen and move inside sub-element fullscreen targets', () => {
  const body = {contains: () => false};
  const root = {contains: (node: unknown) => node === body};
  const readerViewport = {contains: () => false};

  assert.equal(resolveReaderPortalContainer(null, body), body);
  assert.equal(resolveReaderPortalContainer(root, body), body);
  assert.equal(resolveReaderPortalContainer(readerViewport, body), readerViewport);
});
