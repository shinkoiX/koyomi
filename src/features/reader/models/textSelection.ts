import {getReaderSelectionGeometry, isReaderDomPointInside} from './readerDomSelection';
import {nativeReaderSelectionAdapter} from './readerSelectionAdapters';
import type {ReaderSelectionAdapter} from './readerSelectionTypes';

export function hasActiveReaderTextSelection(readerElement: HTMLElement | null) {
  return getActiveReaderTextSelection(readerElement) !== null;
}

export function hasAnyActiveReaderTextSelection(readerElement: HTMLElement | null) {
  if (!readerElement) {
    return false;
  }

  const readerViewport = readerElement.matches('.reader-viewport')
    ? readerElement
    : readerElement.closest<HTMLElement>('.reader-viewport');

  return readerViewport?.dataset.readerTouchSelectionActive === 'true'
    || hasActiveReaderTextSelection(readerElement);
}

export function getActiveReaderTextSelection(
  readerElement: HTMLElement | null,
  adapter: ReaderSelectionAdapter = nativeReaderSelectionAdapter,
) {
  const anchor = adapter.getAnchorPoint();
  const focus = adapter.getFocusPoint();
  const range = adapter.getRange();
  const text = adapter.getText().trim();

  if (
    !readerElement
    || !anchor
    || !focus
    || !range
    || !text
    || !isReaderDomPointInside(anchor, readerElement)
    || !isReaderDomPointInside(focus, readerElement)
    || !isNodeInsideElement(range.commonAncestorContainer, readerElement)
  ) {
    return null;
  }

  const geometry = getReaderSelectionGeometry(anchor, focus);

  return geometry
    ? {
        rect: geometry.focusRect,
        text,
      }
    : null;
}

function isNodeInsideElement(node: Node, element: Element) {
  return element.contains(
    node.nodeType === Node.ELEMENT_NODE
      ? node
      : node.parentElement,
  );
}
