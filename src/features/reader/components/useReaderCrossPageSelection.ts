import {useEffect, useRef, useState} from 'react';

import {
  extendReaderSelectionAtPoint,
  getReaderSelectionFocusPage,
  getReaderSelectionScrollIntent,
  isCurrentReaderPageLastCharacterSelected,
} from '@/features/reader/models/readerCrossPageSelection';
import {getActiveReaderSelectionAdapter} from '@/features/reader/models/readerSelectionAdapters';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {getActiveReaderTextSelection} from '@/features/reader/models/textSelection';

import {
  getReaderCrossPageTrackMaximumOffset,
  getReaderCrossPageTrackPageExtent,
  setReaderCrossPageTrackForwardOffset,
} from './readerCrossPageTrack';
import type {ReaderTouchSelectionController} from './useReaderTouchSelection';

export interface ReaderCrossPageSelectionView {
  mountedThroughPage: number;
  originPage: number;
  phase: 'selecting' | 'settling';
}

interface UseReaderCrossPageSelectionInput {
  chapterId: string;
  commitPage: (pageIndex: number) => boolean;
  currentPage: number;
  ensurePages: (minimumPageCount: number) => boolean;
  frameElement: HTMLDivElement | null;
  flow: ReaderPageFlow;
  isEnabled: boolean;
  isPaginationComplete: boolean;
  pageCount: number;
  touchSelection: ReaderTouchSelectionController;
}

interface ActiveSelectionPointer {
  id: number;
  x: number;
  y: number;
}

const selectionAutoScrollMaximumPxPerSecond = 720;
const selectionPagePreloadRatio = 0.65;
const selectionSettleDurationMs = 240;

export function useReaderCrossPageSelection({
  chapterId,
  commitPage,
  currentPage,
  ensurePages,
  frameElement,
  flow,
  isEnabled,
  isPaginationComplete,
  pageCount,
  touchSelection,
}: UseReaderCrossPageSelectionInput) {
  const [selectionView, setSelectionView] = useState<ReaderCrossPageSelectionView | null>(null);
  const commitPageRef = useRef(commitPage);
  const currentPageRef = useRef(currentPage);
  const ensurePagesRef = useRef(ensurePages);
  const lastFocusPageRef = useRef(currentPage);
  const pageCountRef = useRef(pageCount);
  const paginationCompleteRef = useRef(isPaginationComplete);
  const selectionViewRef = useRef(selectionView);
  const getTouchSelectionPointer = touchSelection.getActivePointer;
  const subscribeTouchSelection = touchSelection.subscribe;
  const touchSelectionAdapter = touchSelection.adapter;

  commitPageRef.current = commitPage;
  currentPageRef.current = currentPage;
  ensurePagesRef.current = ensurePages;
  pageCountRef.current = pageCount;
  paginationCompleteRef.current = isPaginationComplete;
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
    let trackForwardOffset = 0;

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
      trackForwardOffset = setReaderCrossPageTrackForwardOffset(
        flow,
        trackElement,
        startOffset + (targetOffset - startOffset) * easedProgress,
      );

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
          trackForwardOffset,
          (targetPage - activeView.originPage)
            * getReaderCrossPageTrackPageExtent(flow, trackElement),
          timestamp,
        );
      });
    };

    const getActiveSelectionAdapter = () => (
      getActiveReaderSelectionAdapter(touchSelectionAdapter)
    );

    const updateFocusPage = () => {
      const selectionAdapter = getActiveSelectionAdapter();
      const focusPage = selectionAdapter
        ? getReaderSelectionFocusPage(selectionAdapter, frameElement)
        : null;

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
      const selectionAdapter = getActiveSelectionAdapter();

      if (
        !activePointer
        || !activeView
        || activeView.phase !== 'selecting'
        || !selectionAdapter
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
      const scrollIntent = getReaderSelectionScrollIntent(
        flow,
        frameRect,
        activePointer,
      );

      if (scrollIntent.direction === 0) {
        autoScrollStartedAt = null;
        return;
      }

      const scrollSpeed = selectionAutoScrollMaximumPxPerSecond * scrollIntent.intensity;
      trackForwardOffset = setReaderCrossPageTrackForwardOffset(
        flow,
        trackElement,
        trackForwardOffset,
      );
      const maximumOffset = getReaderCrossPageTrackMaximumOffset(flow, trackElement);
      const pageExtent = getReaderCrossPageTrackPageExtent(flow, trackElement);
      const remainingScroll = maximumOffset - trackForwardOffset;

      if (
        scrollIntent.direction === 1
        && remainingScroll <= pageExtent * selectionPagePreloadRatio
      ) {
        const didMountPage = mountNextSelectionPage(activeView);

        if (
          !didMountPage
          && paginationCompleteRef.current
          && remainingScroll <= 1
        ) {
          autoScrollStartedAt = null;
          return;
        }
      }

      trackForwardOffset = setReaderCrossPageTrackForwardOffset(
        flow,
        trackElement,
        trackForwardOffset + scrollIntent.direction * scrollSpeed * elapsedSeconds,
      );

      if (timestamp - lastSelectionExtendAt >= 32) {
        const selectionX = flow === 'vertical'
          ? Math.min(Math.max(activePointer.x, frameRect.left + 4), frameRect.right - 4)
          : activePointer.x;
        const selectionY = flow === 'horizontal'
          ? Math.min(Math.max(activePointer.y, frameRect.top + 4), frameRect.bottom - 4)
          : activePointer.y;

        extendReaderSelectionAtPoint(
          selectionAdapter,
          frameElement,
          flow,
          selectionX,
          selectionY,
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
      trackForwardOffset = 0;
      const trackElement = getPageTrackElement();

      if (trackElement) {
        setReaderCrossPageTrackForwardOffset(flow, trackElement, trackForwardOffset);
      }

      publishSelectionView({
        mountedThroughPage: originPage + 1,
        originPage,
        phase: 'selecting',
      });
      return true;
    };

    const handlePointerDown = (event: PointerEvent) => {
      const targetElement = event.target instanceof Element ? event.target : null;
      const isTouchSelectionHandle = Boolean(
        targetElement?.closest('[data-reader-selection-handle]'),
      );
      const isMousePointer = event.pointerType === 'mouse' && event.button === 0;
      const isTouchPointer = event.pointerType === 'pen' || event.pointerType === 'touch';

      if (
        (!isMousePointer && !isTouchPointer)
        || !targetElement
        || (
          !isTouchSelectionHandle
          && (
            !frameElement.contains(targetElement)
            || !targetElement.closest('.reader-content')
          )
        )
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
      if (
        !activePointer
        || activePointer.id !== event.pointerId
        || (event.pointerType === 'mouse' && (event.buttons & 1) === 0)
      ) {
        return;
      }

      activePointer.x = event.clientX;
      activePointer.y = event.clientY;

      const selectionAdapter = getActiveSelectionAdapter();

      if (!selectionAdapter || !getActiveReaderTextSelection(frameElement, selectionAdapter)) {
        cancelAutoScroll();
        return;
      }

      const scrollIntent = getReaderSelectionScrollIntent(
        flow,
        frameElement.getBoundingClientRect(),
        event,
      );

      if (!selectionViewRef.current) {
        if (
          scrollIntent.direction !== 1
          || !isCurrentReaderPageLastCharacterSelected(
            selectionAdapter,
            frameElement,
            currentPageRef.current,
          )
        ) {
          return;
        }

        if (!activateSelectionView()) {
          return;
        }
      }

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
      const selectionAdapter = getActiveSelectionAdapter();

      if (
        selectionAdapter
        && getActiveReaderTextSelection(frameElement, selectionAdapter)
      ) {
        if (!activePointer && selectionAdapter.source === 'custom-touch') {
          activePointer = getTouchSelectionPointer();
        }

        updateFocusPage();

        const scrollIntent = activePointer
          ? getReaderSelectionScrollIntent(
              flow,
              frameElement.getBoundingClientRect(),
              activePointer,
            )
          : null;

        if (
          activePointer
          && scrollIntent?.direction === 1
          && !selectionViewRef.current
          && isCurrentReaderPageLastCharacterSelected(
            selectionAdapter,
            frameElement,
            currentPageRef.current,
          )
          && activateSelectionView()
        ) {
          startAutoScroll();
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
    const unsubscribeTouchSelection = subscribeTouchSelection(handleSelectionChange);

    return () => {
      cancelAutoScroll();
      unsubscribeTouchSelection();

      if (settleFrame !== null) {
        window.cancelAnimationFrame(settleFrame);
      }

      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointermove', handlePointerMove, true);
      document.removeEventListener('pointerup', handlePointerEnd, true);
      document.removeEventListener('pointercancel', handlePointerEnd, true);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [
    chapterId,
    frameElement,
    flow,
    getTouchSelectionPointer,
    isEnabled,
    subscribeTouchSelection,
    touchSelectionAdapter,
  ]);

  return selectionView;
}
