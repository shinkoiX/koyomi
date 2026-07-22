import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {createReaderPaginationNodes} from '@/features/reader/models/readerIllustrationLayout';
import {
  readerIllustrationBlockClassName,
  readerMeasurableIllustrationClassName,
} from '@/features/reader/models/readerPageHtml';
import {addReaderKinsokuLineBreakHints} from '@/features/reader/models/readerKinsokuLineBreaks';
import {splitReaderPageNode} from '@/features/reader/models/readerPageTextSplitter';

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
  queue.forEach(addReaderKinsokuLineBreakHints);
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
        const {pageNodes, restNodes} = splitReaderPageNode(
          nextNode,
          currentNodes,
          {flow, measureElement, pageHeight, pageWidth},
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

      const {pageNodes, restNodes} = splitReaderPageNode(
        nextNode,
        [],
        {flow, measureElement, pageHeight, pageWidth},
      );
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

function nodesToHtml(nodes: Node[]) {
  const wrapper = document.createElement('div');
  wrapper.replaceChildren(...nodes.map((node) => node.cloneNode(true)));
  return wrapper.innerHTML;
}
