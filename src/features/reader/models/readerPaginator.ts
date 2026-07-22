import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {createReaderPaginationNodes} from '@/features/reader/models/readerIllustrationLayout';
import {
  readerIllustrationBlockClassName,
  readerMeasurableIllustrationClassName,
} from '@/features/reader/models/readerPageHtml';

export interface ReaderPaginatorStyle {
  fontFamily: string;
  fontSize: string;
  letterSpacing: string;
  lineHeight: string | number;
}

export interface ReaderPaginator {
  dispose: () => void;
  isDone: () => boolean;
  nextPage: () => string | null;
}

export function createReaderPaginator(
  flow: ReaderPageFlow,
  html: string,
  contentStyle: ReaderPaginatorStyle,
  pageWidth: number,
  pageHeight: number,
): ReaderPaginator {
  const source = document.createElement('div');
  source.innerHTML = html;
  const measureElement = document.createElement('div');
  applyMeasureStyle(flow, measureElement, contentStyle, pageWidth, pageHeight);
  document.body.appendChild(measureElement);

  const queue = createReaderPaginationNodes(source, pageWidth, pageHeight);
  let currentNodes: Node[] = [];
  let done = false;
  let emittedFallbackPage = false;

  const nextPage = () => {
    if (done) {
      return null;
    }

    while (queue.length > 0) {
      const nextNode = queue.shift() as Node;

      if (isIllustrationNode(nextNode)) {
        if (isMeasurableIllustrationNode(nextNode)) {
          replaceMeasureChildren(measureElement, currentNodes, [nextNode]);

          if (measureFits(measureElement, pageWidth, pageHeight)) {
            currentNodes.push(nextNode);
            continue;
          }
        }

        // Unsized illustrations cannot be measured before loading. Each image
        // stays on its own fallback page instead of sharing a zero-height page.
        if (currentNodes.length > 0) {
          const pageHtml = nodesToHtml(currentNodes);
          currentNodes = [];
          queue.unshift(nextNode);
          return pageHtml;
        }

        if (queue.length === 0) {
          done = true;
        }

        return nodesToHtml([nextNode]);
      }

      replaceMeasureChildren(measureElement, currentNodes, [nextNode]);

      if (measureFits(measureElement, pageWidth, pageHeight)) {
        currentNodes.push(nextNode);
        continue;
      }

      if (currentNodes.length > 0) {
        const {pageNodes, restNodes} = splitNodeForPage(
          nextNode,
          measureElement,
          pageWidth,
          pageHeight,
          currentNodes,
        );

        if (pageNodes.length > 0) {
          const pageHtml = nodesToHtml([...currentNodes, ...pageNodes]);
          currentNodes = [];
          queue.unshift(...restNodes);
          return pageHtml;
        }

        const pageHtml = nodesToHtml(currentNodes);
        currentNodes = [];
        queue.unshift(nextNode);
        return pageHtml;
      }

      const {pageNodes, restNodes} = splitNodeForPage(nextNode, measureElement, pageWidth, pageHeight);
      queue.unshift(...restNodes);
      return nodesToHtml(pageNodes);
    }

    if (currentNodes.length > 0) {
      const pageHtml = nodesToHtml(currentNodes);
      currentNodes = [];
      done = true;
      return pageHtml;
    }

    done = true;
    if (!emittedFallbackPage) {
      emittedFallbackPage = true;
      return html;
    }

    return null;
  };

  return {
    dispose: () => {
      measureElement.remove();
    },
    isDone: () => done,
    nextPage,
  };
}

function isIllustrationNode(node: Node) {
  return node.nodeType === Node.ELEMENT_NODE
    && (node as Element).classList.contains(readerIllustrationBlockClassName);
}

function isMeasurableIllustrationNode(node: Node) {
  return node.nodeType === Node.ELEMENT_NODE
    && (node as Element).classList.contains(readerMeasurableIllustrationClassName);
}

function applyMeasureStyle(
  flow: ReaderPageFlow,
  element: HTMLElement,
  contentStyle: ReaderPaginatorStyle,
  pageWidth: number,
  pageHeight: number,
) {
  element.className = `reader-content reader-page-content reader-${flow}-page-content`;
  element.style.position = 'fixed';
  element.style.visibility = 'hidden';
  element.style.pointerEvents = 'none';
  element.style.left = '-10000px';
  element.style.top = '0';
  element.style.width = `${pageWidth}px`;
  element.style.height = `${pageHeight}px`;
  element.style.overflow = 'visible';
  element.style.writingMode = flow === 'vertical' ? 'vertical-rl' : 'horizontal-tb';
  element.style.textOrientation = flow === 'vertical' ? 'mixed' : 'initial';
  element.style.fontSize = contentStyle.fontSize;
  element.style.lineHeight = String(contentStyle.lineHeight);
  element.style.fontFamily = contentStyle.fontFamily;
  element.style.letterSpacing = contentStyle.letterSpacing;
}

function measureFits(element: HTMLElement, pageWidth: number, pageHeight: number) {
  return element.scrollWidth <= pageWidth + 1 && element.scrollHeight <= pageHeight + 1;
}

function replaceMeasureChildren(measureElement: HTMLElement, ...nodeGroups: Node[][]) {
  measureElement.replaceChildren(
    ...nodeGroups.flatMap((nodes) => nodes.map((node) => node.cloneNode(true))),
  );
}

function splitNodeForPage(
  node: Node,
  measureElement: HTMLElement,
  pageWidth: number,
  pageHeight: number,
  leadingNodes: Node[] = [],
) {
  const textLength = getTextLength(node);

  if (textLength === 0) {
    const pageNodes = [node.cloneNode(true)];
    replaceMeasureChildren(measureElement, leadingNodes, pageNodes);

    if (leadingNodes.length === 0 || measureFits(measureElement, pageWidth, pageHeight)) {
      return {pageNodes, restNodes: []};
    }

    return {pageNodes: [], restNodes: [node.cloneNode(true)]};
  }

  let low = 1;
  let high = textLength;
  let best = 0;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const pageNodes = cloneTextRange(node, 0, middle);
    replaceMeasureChildren(measureElement, leadingNodes, pageNodes);

    if (measureFits(measureElement, pageWidth, pageHeight)) {
      best = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  if (best === 0 && leadingNodes.length === 0) {
    best = 1;
  }

  if (best === 0) {
    return {pageNodes: [], restNodes: [node.cloneNode(true)]};
  }

  return {
    pageNodes: cloneTextRange(node, 0, best),
    restNodes: cloneTextRange(node, best, textLength),
  };
}

function getTextLength(node: Node) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let length = 0;
  let current = walker.nextNode();

  while (current) {
    length += current.textContent?.length ?? 0;
    current = walker.nextNode();
  }

  return length;
}

function getTextPoint(root: Node, offset: number) {
  if (offset <= 0) {
    return {node: root, offset: 0};
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let consumed = 0;
  let current = walker.nextNode();

  while (current) {
    const textLength = current.textContent?.length ?? 0;

    if (consumed + textLength >= offset) {
      return {node: current, offset: offset - consumed};
    }

    consumed += textLength;
    current = walker.nextNode();
  }

  return {node: root, offset: root.childNodes.length};
}

function cloneTextRange(node: Node, start: number, end: number) {
  const wrapper = document.createElement('div');
  wrapper.appendChild(node.cloneNode(true));
  const range = document.createRange();
  const startPoint = getTextPoint(wrapper, start);
  const endPoint = getTextPoint(wrapper, end);
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  return [...range.cloneContents().childNodes].map((child) => child.cloneNode(true));
}

function nodesToHtml(nodes: Node[]) {
  const wrapper = document.createElement('div');
  wrapper.replaceChildren(...nodes.map((node) => node.cloneNode(true)));
  return wrapper.innerHTML;
}
