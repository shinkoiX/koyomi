export interface ReaderSelectionScrollIntent {
  direction: -1 | 0 | 1;
  intensity: number;
}

const selectionScrollZoneRatio = 0.32;
const selectionCaretSearchDistancePx = 96;

export function getReaderSelectionScrollIntent(
  frameRect: Pick<DOMRect, 'bottom' | 'height' | 'top'>,
  pointerY: number,
): ReaderSelectionScrollIntent {
  const zoneHeight = frameRect.height * selectionScrollZoneRatio;
  const topZoneEnd = frameRect.top + zoneHeight;
  const bottomZoneStart = frameRect.bottom - zoneHeight;

  if (pointerY < topZoneEnd) {
    return {
      direction: -1,
      intensity: Math.min(Math.max((topZoneEnd - pointerY) / zoneHeight, 0), 1),
    };
  }

  if (pointerY > bottomZoneStart) {
    return {
      direction: 1,
      intensity: Math.min(Math.max((pointerY - bottomZoneStart) / zoneHeight, 0), 1),
    };
  }

  return {direction: 0, intensity: 0};
}

export function isCurrentReaderPageLastCharacterSelected(
  frameElement: HTMLElement,
  pageIndex: number,
) {
  const selection = document.getSelection();
  const pageElement = frameElement.querySelector<HTMLElement>(
    `[data-reader-page-index="${pageIndex}"]`,
  );

  if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !pageElement) {
    return false;
  }

  const lastCharacterPoint = getLastReaderTextCharacterPoint(pageElement);

  if (!lastCharacterPoint) {
    return false;
  }

  const selectedRange = selection.getRangeAt(0);
  const lastCharacterRange = document.createRange();
  lastCharacterRange.setStart(lastCharacterPoint.node, lastCharacterPoint.offset);
  lastCharacterRange.setEnd(lastCharacterPoint.node, lastCharacterPoint.offset + 1);

  return selectedRange.intersectsNode(lastCharacterPoint.node)
    && selectedRange.compareBoundaryPoints(Range.END_TO_END, lastCharacterRange) >= 0;
}

export function getReaderSelectionFocusPage(frameElement: HTMLElement) {
  const selection = document.getSelection();
  const focusElement = selection?.focusNode?.nodeType === Node.ELEMENT_NODE
    ? selection.focusNode as Element
    : selection?.focusNode?.parentElement;
  const pageElement = focusElement?.closest<HTMLElement>('[data-reader-page-index]');

  if (!pageElement || !frameElement.contains(pageElement)) {
    return null;
  }

  const pageIndex = Number(pageElement.dataset.readerPageIndex);
  return Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex : null;
}

export function extendReaderSelectionAtPoint(
  frameElement: HTMLElement,
  x: number,
  y: number,
  direction: -1 | 1,
) {
  const selection = document.getSelection();

  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return;
  }

  const caretPoint = getReaderCaretPoint(frameElement, x, y, direction);

  if (!caretPoint) {
    return;
  }

  selection.extend(caretPoint.node, caretPoint.offset);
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

function getReaderCaretPoint(
  frameElement: HTMLElement,
  x: number,
  y: number,
  direction: -1 | 1,
) {
  for (let offset = 0; offset <= selectionCaretSearchDistancePx; offset += 8) {
    const caretPoint = getCaretPoint(x, y - offset * direction);
    const caretElement = caretPoint?.node.nodeType === Node.ELEMENT_NODE
      ? caretPoint.node as Element
      : caretPoint?.node.parentElement;

    if (caretPoint && caretElement?.closest('.reader-content') && frameElement.contains(caretElement)) {
      return caretPoint;
    }
  }

  return null;
}

function getCaretPoint(x: number, y: number) {
  const caretPosition = document.caretPositionFromPoint?.(x, y);

  if (caretPosition) {
    return {
      node: caretPosition.offsetNode,
      offset: caretPosition.offset,
    };
  }

  const caretRange = (document as Document & {
    caretRangeFromPoint?: (clientX: number, clientY: number) => Range | null;
  }).caretRangeFromPoint?.(x, y);

  return caretRange
    ? {
      node: caretRange.startContainer,
      offset: caretRange.startOffset,
    }
    : null;
}
