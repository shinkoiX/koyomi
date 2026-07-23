import type {ReaderSelectionAdapter} from './readerSelectionTypes';
import {compareReaderDomPoints} from './readerDomSelection';
import type {ReaderPageFlow} from './readerPageFlow';

export interface ReaderSelectionScrollIntent {
  direction: -1 | 0 | 1;
  intensity: number;
}

interface ReaderSelectionPointerPosition {
  x: number;
  y: number;
}

const selectionScrollZoneRatio = 0.32;
const selectionCaretSearchDistancePx = 96;

export function canCoordinateReaderCrossPageSelection(
  _flow: ReaderPageFlow,
  isPageSliding: boolean,
) {
  return !isPageSliding;
}

export function getReaderSelectionScrollIntent(
  flow: ReaderPageFlow,
  frameRect: Pick<
    DOMRect,
    'bottom' | 'height' | 'left' | 'right' | 'top' | 'width'
  >,
  pointer: ReaderSelectionPointerPosition,
): ReaderSelectionScrollIntent {
  if (flow === 'vertical') {
    const zoneWidth = frameRect.width * selectionScrollZoneRatio;
    const leftZoneEnd = frameRect.left + zoneWidth;
    const rightZoneStart = frameRect.right - zoneWidth;

    if (pointer.x < leftZoneEnd) {
      return {
        direction: 1,
        intensity: Math.min(Math.max((leftZoneEnd - pointer.x) / zoneWidth, 0), 1),
      };
    }

    if (pointer.x > rightZoneStart) {
      return {
        direction: -1,
        intensity: Math.min(Math.max((pointer.x - rightZoneStart) / zoneWidth, 0), 1),
      };
    }

    return {direction: 0, intensity: 0};
  }

  const zoneHeight = frameRect.height * selectionScrollZoneRatio;
  const topZoneEnd = frameRect.top + zoneHeight;
  const bottomZoneStart = frameRect.bottom - zoneHeight;

  if (pointer.y < topZoneEnd) {
    return {
      direction: -1,
      intensity: Math.min(Math.max((topZoneEnd - pointer.y) / zoneHeight, 0), 1),
    };
  }

  if (pointer.y > bottomZoneStart) {
    return {
      direction: 1,
      intensity: Math.min(Math.max((pointer.y - bottomZoneStart) / zoneHeight, 0), 1),
    };
  }

  return {direction: 0, intensity: 0};
}

export function isCurrentReaderPageLastCharacterSelected(
  adapter: ReaderSelectionAdapter,
  frameElement: HTMLElement,
  pageIndex: number,
) {
  const focusPoint = adapter.getFocusPoint();
  const pageElement = frameElement.querySelector<HTMLElement>(
    `[data-reader-page-index="${pageIndex}"]`,
  );

  if (!adapter.isActive() || !focusPoint || !pageElement) {
    return false;
  }

  const lastCharacterPoint = getLastReaderTextCharacterPoint(pageElement);

  if (!lastCharacterPoint) {
    return false;
  }

  return compareReaderDomPoints(focusPoint, {
    node: lastCharacterPoint.node,
    offset: lastCharacterPoint.offset,
  }) >= 0;
}

export function getReaderSelectionFocusPage(
  adapter: ReaderSelectionAdapter,
  frameElement: HTMLElement,
) {
  const focusNode = adapter.getFocusPoint()?.node;
  const focusElement = focusNode?.nodeType === Node.ELEMENT_NODE
    ? focusNode as Element
    : focusNode?.parentElement;
  const pageElement = focusElement?.closest<HTMLElement>('[data-reader-page-index]');

  if (!pageElement || !frameElement.contains(pageElement)) {
    return null;
  }

  const pageIndex = Number(pageElement.dataset.readerPageIndex);
  return Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex : null;
}

export function extendReaderSelectionAtPoint(
  adapter: ReaderSelectionAdapter,
  frameElement: HTMLElement,
  flow: ReaderPageFlow,
  x: number,
  y: number,
  direction: -1 | 1,
) {
  if (!adapter.isActive()) {
    return;
  }

  const selectionPoint = getReaderSelectionPoint(
    frameElement,
    flow,
    x,
    y,
    direction,
  );

  if (!selectionPoint) {
    return;
  }

  adapter.extendFocusAtPoint(frameElement, selectionPoint.x, selectionPoint.y);
}

function getLastReaderTextCharacterPoint(pageElement: HTMLElement) {
  const walker = document.createTreeWalker(pageElement, NodeFilter.SHOW_TEXT);
  let lastCharacterPoint: {node: Text; offset: number} | null = null;
  let currentNode = walker.nextNode();

  while (currentNode) {
    const text = currentNode.textContent ?? '';

    for (let offset = text.length - 1; offset >= 0; offset -= 1) {
      if (!/\s/u.test(text[offset] ?? '')) {
        lastCharacterPoint = {
          node: currentNode as Text,
          offset,
        };
        break;
      }
    }

    currentNode = walker.nextNode();
  }

  return lastCharacterPoint;
}

function getReaderSelectionPoint(
  frameElement: HTMLElement,
  flow: ReaderPageFlow,
  x: number,
  y: number,
  direction: -1 | 1,
) {
  for (let offset = 0; offset <= selectionCaretSearchDistancePx; offset += 8) {
    const candidateX = flow === 'vertical'
      ? x + offset * direction
      : x;
    const candidateY = flow === 'horizontal'
      ? y - offset * direction
      : y;
    const targetElement = document.elementFromPoint(candidateX, candidateY);
    const readerContentElement = targetElement?.closest('.reader-content');

    if (readerContentElement && frameElement.contains(readerContentElement)) {
      return {x: candidateX, y: candidateY};
    }
  }

  return null;
}
