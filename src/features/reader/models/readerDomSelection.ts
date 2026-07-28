import type {
  ReaderDomPoint,
  ReaderSelectionGeometry,
  ReaderSelectionHandlePoint,
  ReaderSelectionRect,
} from './readerSelectionTypes';
import {
  getReaderTextGeometryCaretPoint,
  readerSelectableBlockSelector,
} from './readerDomTextHitTesting';
const wordSegmenter = new Intl.Segmenter(undefined, {granularity: 'word'});
const graphemeSegmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});

interface OrderedReaderRange {
  end: ReaderDomPoint;
  isForward: boolean;
  range: Range;
  start: ReaderDomPoint;
}

export function getReaderCaretPoint(
  readerElement: HTMLElement,
  x: number,
  y: number,
) {
  const caretPosition = document.caretPositionFromPoint?.(x, y);
  const caretPoint = caretPosition
    ? {
        node: caretPosition.offsetNode,
        offset: caretPosition.offset,
      }
    : getWebkitReaderCaretPoint(x, y);

  return caretPoint && isReaderDomPointInside(caretPoint, readerElement)
    ? caretPoint
    : null;
}

export function getReaderTouchCaretPoint(
  readerElement: HTMLElement,
  x: number,
  y: number,
) {
  return getReaderTextGeometryCaretPoint(readerElement, x, y)
    ?? getReaderCaretPoint(readerElement, x, y);
}

export function getReaderWordSelectionAtPoint(
  readerElement: HTMLElement,
  x: number,
  y: number,
) {
  const caretPoint = getReaderTouchCaretPoint(readerElement, x, y);
  const caretElement = getReaderDomPointElement(caretPoint);
  const blockElement = caretElement?.closest<HTMLElement>(readerSelectableBlockSelector);

  if (!caretPoint || !blockElement || !readerElement.contains(blockElement)) {
    return null;
  }

  const text = blockElement.textContent ?? '';

  if (!text.trim()) {
    return null;
  }

  const caretOffset = getReaderBlockTextOffset(blockElement, caretPoint);
  const textRange = getReaderSelectionTextRange(text, caretOffset);

  if (!textRange) {
    return null;
  }

  return {
    anchor: getReaderBlockDomPoint(blockElement, textRange.start),
    focus: getReaderBlockDomPoint(blockElement, textRange.end),
  };
}

export function createReaderSelectionRange(
  anchor: ReaderDomPoint,
  focus: ReaderDomPoint,
) {
  return createOrderedReaderRange(anchor, focus).range;
}

export function getReaderSelectionGeometry(
  anchor: ReaderDomPoint,
  focus: ReaderDomPoint,
): ReaderSelectionGeometry | null {
  const orderedRange = createOrderedReaderRange(anchor, focus);
  const highlightRects = getReaderTextSelectionRects(orderedRange.range);

  if (highlightRects.length === 0) {
    return null;
  }

  const startRect = highlightRects[0] as ReaderSelectionRect;
  const endRect = highlightRects.at(-1) as ReaderSelectionRect;
  const startHandle = getReaderSelectionHandlePoint(orderedRange.start, startRect, 'start');
  const endHandle = getReaderSelectionHandlePoint(orderedRange.end, endRect, 'end');
  const anchorHandle = orderedRange.isForward ? startHandle : endHandle;
  const focusHandle = orderedRange.isForward ? endHandle : startHandle;
  const focusRect = orderedRange.isForward ? endRect : startRect;

  return {
    anchorHandle,
    focusHandle,
    focusRect,
    highlightRects,
  };
}

function getReaderTextSelectionRects(selectionRange: Range) {
  return getReaderSelectionTextNodes(selectionRange).flatMap((textNode) => {
    const startOffset = textNode === selectionRange.startContainer
      ? selectionRange.startOffset
      : 0;
    const endOffset = textNode === selectionRange.endContainer
      ? selectionRange.endOffset
      : textNode.length;

    if (
      startOffset >= endOffset
      || !textNode.data.slice(startOffset, endOffset).trim()
    ) {
      return [];
    }

    const textRange = document.createRange();
    textRange.setStart(textNode, startOffset);
    textRange.setEnd(textNode, endOffset);

    return Array.from(textRange.getClientRects())
      .filter((rect) => rect.width > 0 && rect.height > 0)
      .map(toReaderSelectionRect);
  });
}

function getReaderSelectionTextNodes(selectionRange: Range) {
  const rootNode = selectionRange.commonAncestorContainer;

  if (rootNode.nodeType === Node.TEXT_NODE) {
    return [rootNode as Text];
  }

  const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let currentNode = walker.nextNode();

  while (currentNode) {
    if (selectionRange.intersectsNode(currentNode)) {
      textNodes.push(currentNode as Text);
    }

    currentNode = walker.nextNode();
  }

  return textNodes;
}

export function compareReaderDomPoints(left: ReaderDomPoint, right: ReaderDomPoint) {
  if (left.node === right.node) {
    return Math.sign(left.offset - right.offset);
  }

  const leftRange = document.createRange();
  const rightRange = document.createRange();
  leftRange.setStart(left.node, left.offset);
  leftRange.collapse(true);
  rightRange.setStart(right.node, right.offset);
  rightRange.collapse(true);
  return leftRange.compareBoundaryPoints(Range.START_TO_START, rightRange);
}

export function isReaderDomPointInside(
  point: ReaderDomPoint,
  readerElement: HTMLElement,
) {
  const pointElement = getReaderDomPointElement(point);
  const readerContentElement = pointElement?.closest('.reader-content');
  return Boolean(readerContentElement && readerElement.contains(readerContentElement));
}

function createOrderedReaderRange(
  anchor: ReaderDomPoint,
  focus: ReaderDomPoint,
): OrderedReaderRange {
  const isForward = compareReaderDomPoints(anchor, focus) <= 0;
  const start = isForward ? anchor : focus;
  const end = isForward ? focus : anchor;
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);

  return {end, isForward, range, start};
}

export function getReaderSelectionTextRange(text: string, caretOffset: number) {
  const lookupOffset = Math.min(Math.max(caretOffset, 0), Math.max(text.length - 1, 0));
  const wordSegment = Array.from(wordSegmenter.segment(text)).find((segment) => (
    segment.index <= lookupOffset
    && lookupOffset < segment.index + segment.segment.length
    && segment.isWordLike
  ));

  if (wordSegment) {
    return {
      end: wordSegment.index + wordSegment.segment.length,
      start: wordSegment.index,
    };
  }

  const grapheme = Array.from(graphemeSegmenter.segment(text)).find((segment) => (
    segment.index <= lookupOffset
    && lookupOffset < segment.index + segment.segment.length
  ));

  return grapheme
    ? {
        end: grapheme.index + grapheme.segment.length,
        start: grapheme.index,
      }
    : null;
}

function getReaderBlockTextOffset(
  blockElement: HTMLElement,
  point: ReaderDomPoint,
) {
  const range = document.createRange();
  range.selectNodeContents(blockElement);
  range.setEnd(point.node, point.offset);
  return range.toString().length;
}

function getReaderBlockDomPoint(
  blockElement: HTMLElement,
  textOffset: number,
): ReaderDomPoint {
  const walker = document.createTreeWalker(blockElement, NodeFilter.SHOW_TEXT);
  let consumed = 0;
  let currentNode = walker.nextNode();

  while (currentNode) {
    const textLength = currentNode.textContent?.length ?? 0;

    if (consumed + textLength >= textOffset) {
      return {
        node: currentNode,
        offset: textOffset - consumed,
      };
    }

    consumed += textLength;
    currentNode = walker.nextNode();
  }

  return {
    node: blockElement,
    offset: blockElement.childNodes.length,
  };
}

function getReaderSelectionHandlePoint(
  point: ReaderDomPoint,
  fallbackRect: ReaderSelectionRect,
  boundary: 'end' | 'start',
): ReaderSelectionHandlePoint {
  const caretRect = getReaderDomPointRect(point);
  const pointElement = getReaderDomPointElement(point);
  const writingMode = pointElement
    ? window.getComputedStyle(pointElement.closest('.reader-content') ?? pointElement).writingMode
    : 'horizontal-tb';
  const isVertical = writingMode.startsWith('vertical');

  if (caretRect && (caretRect.width > 0 || caretRect.height > 0)) {
    return isVertical
      ? {x: caretRect.left, y: caretRect.top}
      : {x: caretRect.left, y: caretRect.bottom};
  }

  if (isVertical) {
    return boundary === 'start'
      ? {x: fallbackRect.right, y: fallbackRect.top}
      : {x: fallbackRect.left, y: fallbackRect.bottom};
  }

  return boundary === 'start'
    ? {x: fallbackRect.left, y: fallbackRect.bottom}
    : {x: fallbackRect.right, y: fallbackRect.bottom};
}

function getReaderDomPointRect(point: ReaderDomPoint) {
  const range = document.createRange();
  range.setStart(point.node, point.offset);
  range.collapse(true);
  const rect = Array.from(range.getClientRects()).find((candidate) => (
    candidate.width > 0 || candidate.height > 0
  )) ?? range.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0 ? rect : null;
}

function getReaderDomPointElement(point: ReaderDomPoint | null) {
  if (!point) {
    return null;
  }

  return point.node.nodeType === Node.ELEMENT_NODE
    ? point.node as Element
    : point.node.parentElement;
}

function getWebkitReaderCaretPoint(x: number, y: number) {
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

function toReaderSelectionRect(rect: DOMRect): ReaderSelectionRect {
  return {
    bottom: rect.bottom,
    height: rect.height,
    left: rect.left,
    right: rect.right,
    top: rect.top,
    width: rect.width,
  };
}
