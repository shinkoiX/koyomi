import {useEffect, useRef, useState} from 'react';

import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';

export interface ReaderCrossPageSelectionView {
  mountedThroughPage: number;
  originPage: number;
  phase: 'selecting' | 'settling';
}

interface UseReaderDesktopCrossPageSelectionInput {
  chapterId: string;
  commitPage: (pageIndex: number) => boolean;
  currentPage: number;
  ensurePages: (minimumPageCount: number) => boolean;
  frameElement: HTMLDivElement | null;
  isEnabled: boolean;
  pageCount: number;
}

interface ActiveSelectionPointer {
  id: number;
  x: number;
  y: number;
}

interface SelectionScrollIntent {
  direction: -1 | 0 | 1;
  intensity: number;
}

const selectionScrollZoneRatio = 0.32;
const selectionAutoScrollMaximumPxPerSecond = 720;
const selectionCaretSearchDistancePx = 96;
const selectionPagePreloadRatio = 0.65;
const selectionSettleDurationMs = 240;

export function useReaderDesktopCrossPageSelection({
  chapterId,
  commitPage,
  currentPage,
  ensurePages,
  frameElement,
  isEnabled,
  pageCount,
}: UseReaderDesktopCrossPageSelectionInput) {
  const [selectionView, setSelectionView] = useState<ReaderCrossPageSelectionView | null>(null);
  const commitPageRef = useRef(commitPage);
  const currentPageRef = useRef(currentPage);
  const ensurePagesRef = useRef(ensurePages);
  const lastFocusPageRef = useRef(currentPage);
  const pageCountRef = useRef(pageCount);
  const selectionViewRef = useRef(selectionView);

  commitPageRef.current = commitPage;
  currentPageRef.current = currentPage;
  ensurePagesRef.current = ensurePages;
  pageCountRef.current = pageCount;
  selectionViewRef.current = selectionView;

  useEffect(() => {
    selectionViewRef.current = null;
    lastFocusPageRef.current = currentPageRef.current;
    setSelectionView(null);
  }, [chapterId]);

  useEffect(() => {
    if (!isEnabled) {
      selectionViewRef.current = null;
      setSelectionView(null);
    }
  }, [isEnabled]);

  useEffect(() => {
    if (!frameElement || !isEnabled) {
      return;
    }

    let activePointer: ActiveSelectionPointer | null = null;
    let autoScrollFrame: number | null = null;
    let autoScrollStartedAt: number | null = null;
    let lastSelectionExtendAt = 0;
    let settleFrame: number | null = null;

    const publishSelectionView = (nextView: ReaderCrossPageSelectionView | null) => {
      selectionViewRef.current = nextView;
      setSelectionView(nextView);
    };

    const getPageTrackElement = () => (
      frameElement.querySelector<HTMLElement>('.reader-page-track')
    );

    const cancelAutoScroll = () => {
      if (autoScrollFrame !== null) {
        window.cancelAnimationFrame(autoScrollFrame);
        autoScrollFrame = null;
      }

      autoScrollStartedAt = null;
      lastSelectionExtendAt = 0;
    };

    const finishSettle = (targetPage: number) => {
      settleFrame = null;
      commitPageRef.current(targetPage);
      publishSelectionView(null);
    };

    const runSettle = (
      trackElement: HTMLElement,
      targetPage: number,
      startedAt: number,
      startOffset: number,
      targetOffset: number,
      timestamp: number,
    ) => {
      const progress = Math.min(Math.max((timestamp - startedAt) / selectionSettleDurationMs, 0), 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      trackElement.scrollTop = startOffset + (targetOffset - startOffset) * easedProgress;

      if (progress >= 1) {
        finishSettle(targetPage);
        return;
      }

      settleFrame = window.requestAnimationFrame((nextTimestamp) => {
        runSettle(trackElement, targetPage, startedAt, startOffset, targetOffset, nextTimestamp);
      });
    };

    const startSettle = () => {
      const activeView = selectionViewRef.current;

      if (!activeView || activeView.phase === 'settling') {
        return;
      }

      cancelAutoScroll();
      activePointer = null;
      const targetPage = Math.min(
        Math.max(lastFocusPageRef.current, activeView.originPage),
        activeView.mountedThroughPage,
      );
      publishSelectionView({...activeView, phase: 'settling'});

      settleFrame = window.requestAnimationFrame((timestamp) => {
        const trackElement = getPageTrackElement();

        if (!trackElement) {
          finishSettle(targetPage);
          return;
        }

        runSettle(
          trackElement,
          targetPage,
          timestamp,
          trackElement.scrollTop,
          (targetPage - activeView.originPage) * trackElement.clientHeight,
          timestamp,
        );
      });
    };

    const updateFocusPage = () => {
      const focusPage = getReaderSelectionFocusPage(frameElement);

      if (focusPage !== null) {
        lastFocusPageRef.current = focusPage;
      }
    };

    const mountNextSelectionPage = (activeView: ReaderCrossPageSelectionView) => {
      const nextPage = activeView.mountedThroughPage + 1;

      if (pageCountRef.current <= nextPage && !ensurePagesRef.current(nextPage + 1)) {
        return false;
      }

      publishSelectionView({
        ...activeView,
        mountedThroughPage: nextPage,
      });
      return true;
    };

    const runAutoScroll = (timestamp: number) => {
      autoScrollFrame = null;
      const activeView = selectionViewRef.current;

      if (
        !activePointer
        || !activeView
        || activeView.phase !== 'selecting'
      ) {
        autoScrollStartedAt = null;
        return;
      }

      const trackElement = getPageTrackElement();

      if (!trackElement) {
        autoScrollFrame = window.requestAnimationFrame(runAutoScroll);
        return;
      }

      const elapsedSeconds = autoScrollStartedAt === null
        ? 0
        : Math.min((timestamp - autoScrollStartedAt) / 1000, 0.05);
      autoScrollStartedAt = timestamp;
      const frameRect = frameElement.getBoundingClientRect();
      const scrollIntent = getSelectionScrollIntent(frameRect, activePointer.y);

      if (scrollIntent.direction === 0) {
        autoScrollStartedAt = null;
        return;
      }

      const scrollSpeed = selectionAutoScrollMaximumPxPerSecond * scrollIntent.intensity;
      const remainingScroll = trackElement.scrollHeight - trackElement.clientHeight - trackElement.scrollTop;

      if (
        scrollIntent.direction === 1
        && remainingScroll <= trackElement.clientHeight * selectionPagePreloadRatio
      ) {
        mountNextSelectionPage(activeView);
      }

      trackElement.scrollTop += scrollIntent.direction * scrollSpeed * elapsedSeconds;

      if (timestamp - lastSelectionExtendAt >= 32) {
        extendReaderSelectionAtPoint(
          frameElement,
          activePointer.x,
          Math.min(Math.max(activePointer.y, frameRect.top + 4), frameRect.bottom - 4),
          scrollIntent.direction,
        );
        updateFocusPage();
        lastSelectionExtendAt = timestamp;
      }

      autoScrollFrame = window.requestAnimationFrame(runAutoScroll);
    };

    const startAutoScroll = () => {
      if (autoScrollFrame === null) {
        autoScrollFrame = window.requestAnimationFrame(runAutoScroll);
      }
    };

    const activateSelectionView = () => {
      const originPage = currentPageRef.current;

      if (pageCountRef.current <= originPage + 1 && !ensurePagesRef.current(originPage + 2)) {
        return false;
      }

      lastFocusPageRef.current = originPage;
      publishSelectionView({
        mountedThroughPage: originPage + 1,
        originPage,
        phase: 'selecting',
      });
      return true;
    };

    const handlePointerDown = (event: PointerEvent) => {
      const targetElement = event.target instanceof Element ? event.target : null;

      if (
        event.pointerType !== 'mouse'
        || event.button !== 0
        || !targetElement
        || !frameElement.contains(targetElement)
        || !targetElement.closest('.reader-content')
      ) {
        activePointer = null;
        return;
      }

      activePointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!activePointer || activePointer.id !== event.pointerId || (event.buttons & 1) === 0) {
        return;
      }

      activePointer.x = event.clientX;
      activePointer.y = event.clientY;

      if (!hasActiveReaderTextSelection(frameElement)) {
        cancelAutoScroll();
        return;
      }

      if (!selectionViewRef.current) {
        if (!isCurrentPageLastCharacterSelected(frameElement, currentPageRef.current)) {
          return;
        }

        if (!activateSelectionView()) {
          return;
        }
      }

      const scrollIntent = getSelectionScrollIntent(frameElement.getBoundingClientRect(), event.clientY);

      if (scrollIntent.direction === 0) {
        cancelAutoScroll();
      } else {
        startAutoScroll();
      }
    };

    const handlePointerEnd = (event: PointerEvent) => {
      if (activePointer?.id !== event.pointerId) {
        return;
      }

      updateFocusPage();
      activePointer = null;
      cancelAutoScroll();
    };

    const handleSelectionChange = () => {
      if (hasActiveReaderTextSelection(frameElement)) {
        updateFocusPage();

        if (
          activePointer
          && !selectionViewRef.current
          && isCurrentPageLastCharacterSelected(frameElement, currentPageRef.current)
          && activateSelectionView()
        ) {
          const scrollIntent = getSelectionScrollIntent(
            frameElement.getBoundingClientRect(),
            activePointer.y,
          );

          if (scrollIntent.direction !== 0) {
            startAutoScroll();
          }
        }

        return;
      }

      startSettle();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('pointermove', handlePointerMove, true);
    document.addEventListener('pointerup', handlePointerEnd, true);
    document.addEventListener('pointercancel', handlePointerEnd, true);
    document.addEventListener('selectionchange', handleSelectionChange);

    return () => {
      cancelAutoScroll();

      if (settleFrame !== null) {
        window.cancelAnimationFrame(settleFrame);
      }

      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointermove', handlePointerMove, true);
      document.removeEventListener('pointerup', handlePointerEnd, true);
      document.removeEventListener('pointercancel', handlePointerEnd, true);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [chapterId, frameElement, isEnabled]);

  return selectionView;
}

function isCurrentPageLastCharacterSelected(frameElement: HTMLElement, pageIndex: number) {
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

function getReaderSelectionFocusPage(frameElement: HTMLElement) {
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

function getSelectionScrollIntent(frameRect: DOMRect, pointerY: number): SelectionScrollIntent {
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

function extendReaderSelectionAtPoint(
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
