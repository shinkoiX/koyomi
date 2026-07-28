import type {ReaderDomPoint} from './readerSelectionTypes';

export const readerSelectableBlockSelector = [
  '.reader-paragraph',
  '.reader-chapter-heading',
  '.reader-section-heading',
].join(',');

const graphemeSegmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});

interface ReaderTextHit {
  distanceSquared: number;
  point: ReaderDomPoint;
}

export function getReaderTextGeometryCaretPoint(
  readerElement: HTMLElement,
  x: number,
  y: number,
) {
  const blockElement = getReaderSelectableBlockAtPoint(readerElement, x, y);

  if (!blockElement) {
    return null;
  }

  const computedStyle = window.getComputedStyle(blockElement);
  const isVertical = computedStyle.writingMode.startsWith('vertical');
  const isRightToLeft = computedStyle.direction === 'rtl';
  const walker = document.createTreeWalker(blockElement, NodeFilter.SHOW_TEXT);
  let closestHit: ReaderTextHit | null = null;
  let currentNode = walker.nextNode();

  while (currentNode) {
    const textNode = currentNode as Text;

    for (const segment of graphemeSegmenter.segment(textNode.data)) {
      const range = document.createRange();
      const startOffset = segment.index;
      const endOffset = segment.index + segment.segment.length;
      range.setStart(textNode, startOffset);
      range.setEnd(textNode, endOffset);

      for (const rect of range.getClientRects()) {
        if (rect.width <= 0 && rect.height <= 0) {
          continue;
        }

        const distanceSquared = getPointToRectDistanceSquared(x, y, rect);

        if (!closestHit || distanceSquared < closestHit.distanceSquared) {
          closestHit = {
            distanceSquared,
            point: {
              node: textNode,
              offset: getReaderTextSegmentCaretOffset({
                endOffset,
                isRightToLeft,
                isVertical,
                rect,
                startOffset,
                x,
                y,
              }),
            },
          };
        }
      }
    }

    currentNode = walker.nextNode();
  }

  return closestHit?.point ?? null;
}

export function getReaderTextSegmentCaretOffset(input: {
  endOffset: number;
  isRightToLeft: boolean;
  isVertical: boolean;
  rect: Pick<DOMRect, 'bottom' | 'left' | 'right' | 'top'>;
  startOffset: number;
  x: number;
  y: number;
}) {
  const isAfter = input.isVertical
    ? input.y >= (input.rect.top + input.rect.bottom) / 2
    : input.isRightToLeft
      ? input.x < (input.rect.left + input.rect.right) / 2
      : input.x >= (input.rect.left + input.rect.right) / 2;

  return isAfter ? input.endOffset : input.startOffset;
}

function getReaderSelectableBlockAtPoint(
  readerElement: HTMLElement,
  x: number,
  y: number,
) {
  for (const hitElement of document.elementsFromPoint(x, y)) {
    const blockElement = hitElement.closest<HTMLElement>(readerSelectableBlockSelector);

    if (blockElement && readerElement.contains(blockElement)) {
      return blockElement;
    }
  }

  return null;
}

function getPointToRectDistanceSquared(
  x: number,
  y: number,
  rect: Pick<DOMRect, 'bottom' | 'left' | 'right' | 'top'>,
) {
  const deltaX = x < rect.left
    ? rect.left - x
    : x > rect.right
      ? x - rect.right
      : 0;
  const deltaY = y < rect.top
    ? rect.top - y
    : y > rect.bottom
      ? y - rect.bottom
      : 0;

  return deltaX * deltaX + deltaY * deltaY;
}
