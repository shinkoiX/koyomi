import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

const atomicInlineSelector = 'ruby, sup, sub';
const graphemeSegmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
const visualLineOverlapTolerancePx = 0.5;

export interface ReaderPageNodeSplit {
  pageNodes: Node[];
  restNodes: Node[];
}

interface ReaderPageTextSplitMeasurement {
  flow: ReaderPageFlow;
  measureElement: HTMLElement;
  pageHeight: number;
  pageWidth: number;
}

interface PhysicalRect {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface TextRange {
  end: number;
  start: number;
}

export function splitReaderPageNode(
  node: Node,
  leadingNodes: Node[],
  measurement: ReaderPageTextSplitMeasurement,
): ReaderPageNodeSplit {
  const text = node.textContent ?? '';

  if (text.length === 0) {
    const pageNodes = [node.cloneNode(true)];

    if (
      leadingNodes.length === 0
      || pageNodesFit(measurement, [...leadingNodes, ...pageNodes])
    ) {
      return {pageNodes, restNodes: []};
    }

    return {pageNodes: [], restNodes: [node.cloneNode(true)]};
  }

  const atomicRanges = readAtomicTextRanges(node);
  const safeBreakOffsets = getReaderGraphemeBreakOffsets(text)
    .filter((offset) => isSafeBreakOffset(offset, atomicRanges));
  const fittingBreakOffset = findLargestFittingOffset(
    safeBreakOffsets,
    (offset) => pageNodesFit(measurement, [
      ...leadingNodes,
      ...cloneTextRange(node, 0, offset),
    ]),
  );
  const visualLineRange = fittingBreakOffset > 0
    ? readVisualLineRange(
        node,
        leadingNodes,
        safeBreakOffsets,
        fittingBreakOffset,
        measurement,
      )
    : null;
  const breakOffset = resolveReaderVisualLineBreakOffset({
    fittingBreakOffset,
    hasLeadingNodes: leadingNodes.length > 0,
    safeBreakOffsets,
    visualLineRange,
  });

  if (breakOffset === null) {
    return {pageNodes: [], restNodes: [node.cloneNode(true)]};
  }

  return {
    pageNodes: cloneTextRange(node, 0, breakOffset),
    restNodes: cloneTextRange(node, breakOffset, text.length),
  };
}

export function resolveReaderVisualLineBreakOffset({
  fittingBreakOffset,
  hasLeadingNodes,
  safeBreakOffsets,
  visualLineRange,
}: {
  fittingBreakOffset: number;
  hasLeadingNodes: boolean;
  safeBreakOffsets: number[];
  visualLineRange: TextRange | null;
}) {
  if (fittingBreakOffset === 0) {
    return hasLeadingNodes ? null : safeBreakOffsets[0] ?? null;
  }

  if (!visualLineRange || fittingBreakOffset >= visualLineRange.end) {
    return fittingBreakOffset;
  }

  if (visualLineRange.start > 0) {
    return visualLineRange.start;
  }

  return hasLeadingNodes ? null : fittingBreakOffset;
}

export function getReaderGraphemeBreakOffsets(text: string) {
  return Array.from(
    graphemeSegmenter.segment(text),
    (segment) => segment.index + segment.segment.length,
  );
}

function findLargestFittingOffset(
  offsets: number[],
  fits: (offset: number) => boolean,
) {
  let low = 0;
  let high = offsets.length - 1;
  let best = 0;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const offset = offsets[middle] as number;

    if (fits(offset)) {
      best = offset;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return best;
}

function readVisualLineRange(
  node: Node,
  leadingNodes: Node[],
  safeBreakOffsets: number[],
  fittingBreakOffset: number,
  measurement: ReaderPageTextSplitMeasurement,
): TextRange | null {
  const renderedNode = node.cloneNode(true);
  measurement.measureElement.replaceChildren(
    ...leadingNodes.map((leadingNode) => leadingNode.cloneNode(true)),
    renderedNode,
  );
  const targetIndex = safeBreakOffsets.indexOf(fittingBreakOffset);

  if (targetIndex < 0) {
    return null;
  }

  const rectCache = new Map<number, PhysicalRect | null>();
  const readUnitRect = (index: number) => {
    const cachedRect = rectCache.get(index);

    if (cachedRect !== undefined) {
      return cachedRect;
    }

    const rect = readTextUnitRect(renderedNode, safeBreakOffsets, index);
    rectCache.set(index, rect);
    return rect;
  };
  const targetRect = readUnitRect(targetIndex);

  if (!targetRect) {
    return null;
  }

  let startIndex = targetIndex;
  let endIndex = targetIndex;

  while (startIndex > 0) {
    const previousRect = readUnitRect(startIndex - 1);

    if (!previousRect || !rectsShareVisualLine(previousRect, targetRect, measurement.flow)) {
      break;
    }

    startIndex -= 1;
  }

  while (endIndex < safeBreakOffsets.length - 1) {
    const nextRect = readUnitRect(endIndex + 1);

    if (!nextRect || !rectsShareVisualLine(nextRect, targetRect, measurement.flow)) {
      break;
    }

    endIndex += 1;
  }

  return {
    end: safeBreakOffsets[endIndex] as number,
    start: startIndex === 0 ? 0 : safeBreakOffsets[startIndex - 1] as number,
  };
}

function readTextUnitRect(
  root: Node,
  safeBreakOffsets: number[],
  index: number,
): PhysicalRect | null {
  const start = index === 0 ? 0 : safeBreakOffsets[index - 1] as number;
  const end = safeBreakOffsets[index] as number;
  const textLength = root.textContent?.length ?? 0;
  const range = document.createRange();
  const startPoint = getTextPoint(root, start, textLength);
  const endPoint = getTextPoint(root, end, textLength);
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 || rect.height > 0);

  if (rects.length === 0) {
    return null;
  }

  return {
    bottom: Math.max(...rects.map((rect) => rect.bottom)),
    left: Math.min(...rects.map((rect) => rect.left)),
    right: Math.max(...rects.map((rect) => rect.right)),
    top: Math.min(...rects.map((rect) => rect.top)),
  };
}

function rectsShareVisualLine(
  left: PhysicalRect,
  right: PhysicalRect,
  flow: ReaderPageFlow,
) {
  const overlap = flow === 'vertical'
    ? Math.min(left.right, right.right) - Math.max(left.left, right.left)
    : Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top);
  return overlap > visualLineOverlapTolerancePx;
}

function pageNodesFit(
  measurement: ReaderPageTextSplitMeasurement,
  nodes: Node[],
) {
  measurement.measureElement.replaceChildren(
    ...nodes.map((node) => node.cloneNode(true)),
  );
  return measurement.measureElement.scrollWidth <= measurement.pageWidth + 1
    && measurement.measureElement.scrollHeight <= measurement.pageHeight + 1;
}

function readAtomicTextRanges(root: Node) {
  if (root.nodeType !== Node.ELEMENT_NODE) {
    return [];
  }

  const atomicElements = [
    ...((root as Element).matches(atomicInlineSelector) ? [root as Element] : []),
    ...(root as Element).querySelectorAll(atomicInlineSelector),
  ];
  const textNodes = readTextNodes(root);

  return atomicElements.flatMap((element): TextRange[] => {
    const elementTextNodes = textNodes.filter(({node}) => element.contains(node));
    const firstTextNode = elementTextNodes[0];
    const lastTextNode = elementTextNodes.at(-1);

    return firstTextNode && lastTextNode
      ? [{end: lastTextNode.end, start: firstTextNode.start}]
      : [];
  });
}

function readTextNodes(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Array<{end: number; node: Text; start: number}> = [];
  let offset = 0;
  let current = walker.nextNode();

  while (current) {
    const start = offset;
    offset += current.textContent?.length ?? 0;
    textNodes.push({end: offset, node: current as Text, start});
    current = walker.nextNode();
  }

  return textNodes;
}

function isSafeBreakOffset(offset: number, atomicRanges: TextRange[]) {
  return atomicRanges.every((range) => offset <= range.start || offset >= range.end);
}

function cloneTextRange(node: Node, start: number, end: number) {
  if (start === end) {
    return [];
  }

  const wrapper = document.createElement('div');
  wrapper.appendChild(node.cloneNode(true));
  const range = document.createRange();
  const textLength = wrapper.textContent?.length ?? 0;
  const startPoint = getTextPoint(wrapper, start, textLength);
  const endPoint = getTextPoint(wrapper, end, textLength);
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  return [...range.cloneContents().childNodes].map((child) => child.cloneNode(true));
}

function getTextPoint(root: Node, offset: number, textLength: number) {
  if (offset <= 0) {
    return {node: root, offset: 0};
  }

  if (offset >= textLength) {
    return {node: root, offset: root.childNodes.length};
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let consumed = 0;
  let current = walker.nextNode();

  while (current) {
    const currentTextLength = current.textContent?.length ?? 0;

    if (consumed + currentTextLength >= offset) {
      return snapPointAfterAtomicElement(root, {
        node: current,
        offset: offset - consumed,
      }, offset);
    }

    consumed += currentTextLength;
    current = walker.nextNode();
  }

  return {node: root, offset: root.childNodes.length};
}

function snapPointAfterAtomicElement(
  root: Node,
  point: {node: Node; offset: number},
  textOffset: number,
) {
  let element = point.node.parentElement;
  let matchingElement: Element | null = null;

  while (element && element !== root) {
    if (element.matches(atomicInlineSelector)) {
      const range = readElementTextRange(root, element);

      if (range?.end === textOffset) {
        matchingElement = element;
      }
    }

    element = element.parentElement;
  }

  if (!matchingElement?.parentNode) {
    return point;
  }

  return {
    node: matchingElement.parentNode,
    offset: [...matchingElement.parentNode.childNodes].indexOf(matchingElement) + 1,
  };
}

function readElementTextRange(root: Node, target: Element): TextRange | null {
  const textNodes = readTextNodes(root).filter(({node}) => target.contains(node));
  const firstTextNode = textNodes[0];
  const lastTextNode = textNodes.at(-1);
  return firstTextNode && lastTextNode
    ? {end: lastTextNode.end, start: firstTextNode.start}
    : null;
}
