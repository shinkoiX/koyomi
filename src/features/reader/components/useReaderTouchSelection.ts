import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import {
  compareReaderDomPoints,
  getReaderSelectionGeometry,
  getReaderWordSelectionAtPoint,
} from '@/features/reader/models/readerDomSelection';
import {
  createTouchReaderSelectionAdapter,
  nativeReaderSelectionAdapter,
} from '@/features/reader/models/readerSelectionAdapters';
import type {
  ReaderDomPoint,
  ReaderSelectionAdapter,
  ReaderSelectionGeometry,
} from '@/features/reader/models/readerSelectionTypes';

import {
  getReaderTouchPointerDistance,
  getReaderTouchSelectionContainer,
  releaseReaderTouchPointer,
  setReaderSelectionInput,
  setReaderTouchPointer,
  setTouchSelectionActive,
} from './readerTouchSelectionPointer';

export type ReaderTouchSelectionPhase =
  | 'dragging'
  | 'idle'
  | 'pressing'
  | 'selected'
  | 'selecting';

export interface ReaderTouchSelectionPresentation {
  geometry: ReaderSelectionGeometry;
  phase: Exclude<ReaderTouchSelectionPhase, 'idle' | 'pressing'>;
}

export interface ReaderTouchSelectionController {
  adapter: ReaderSelectionAdapter;
  clearSelection: () => void;
  getActivePointer: () => ActiveReaderTouchPointer | null;
  presentation: ReaderTouchSelectionPresentation | null;
  startHandleDrag: (
    handle: 'anchor' | 'focus',
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  subscribe: (listener: () => void) => () => void;
}

interface ReaderTouchSelectionPoints {
  anchor: ReaderDomPoint;
  focus: ReaderDomPoint;
}

interface ReaderTouchPointerCandidate {
  container: HTMLElement;
  id: number;
  x: number;
  y: number;
}

interface ActiveReaderTouchPointer {
  container: HTMLElement;
  id: number;
  x: number;
  y: number;
}

interface UseReaderTouchSelectionInput {
  chapterId: string;
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  layoutKey: string;
  readerRef: RefObject<HTMLDivElement | null>;
}

const readerTouchLongPressDurationMs = 450;
const readerTouchLongPressMovementLimitPx = 10;

export function useReaderTouchSelection({
  chapterId,
  contentContainerRef,
  isEnabled,
  layoutKey,
  readerRef,
}: UseReaderTouchSelectionInput): ReaderTouchSelectionController {
  const [presentation, setPresentation] = useState<ReaderTouchSelectionPresentation | null>(null);
  const activePointerRef = useRef<ActiveReaderTouchPointer | null>(null);
  const dismissPointerRef = useRef<Pick<
    ActiveReaderTouchPointer,
    'id' | 'x' | 'y'
  > | null>(null);
  const listenersRef = useRef(new Set<() => void>());
  const longPressTimeoutRef = useRef<number | null>(null);
  const phaseRef = useRef<ReaderTouchSelectionPhase>('idle');
  const pointerCandidateRef = useRef<ReaderTouchPointerCandidate | null>(null);
  const pointsRef = useRef<ReaderTouchSelectionPoints | null>(null);

  const notifySelectionChange = useCallback(() => {
    for (const listener of listenersRef.current) {
      listener();
    }
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimeoutRef.current !== null) {
      window.clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
  }, []);

  const clearSelection = useCallback(() => {
    clearLongPress();
    activePointerRef.current = null;
    dismissPointerRef.current = null;
    phaseRef.current = 'idle';
    pointerCandidateRef.current = null;
    pointsRef.current = null;
    setPresentation(null);
    setTouchSelectionActive(readerRef.current, false);
    notifySelectionChange();
  }, [clearLongPress, notifySelectionChange, readerRef]);

  const publishSelection = useCallback((phase: ReaderTouchSelectionPresentation['phase']) => {
    const points = pointsRef.current;
    const geometry = points
      ? getReaderSelectionGeometry(points.anchor, points.focus)
      : null;

    if (!geometry) {
      return;
    }

    phaseRef.current = phase;
    setPresentation({geometry, phase});
    setTouchSelectionActive(readerRef.current, true);
    notifySelectionChange();
  }, [notifySelectionChange, readerRef]);

  const publishFocus = useCallback((point: ReaderDomPoint) => {
    const points = pointsRef.current;

    if (!points || compareReaderDomPoints(points.anchor, point) === 0) {
      return;
    }

    pointsRef.current = {...points, focus: point};

    if (
      phaseRef.current === 'dragging'
      || phaseRef.current === 'selecting'
      || phaseRef.current === 'selected'
    ) {
      publishSelection(phaseRef.current);
    }
  }, [publishSelection]);

  const adapter = useMemo(() => createTouchReaderSelectionAdapter({
    clear: clearSelection,
    getAnchorPoint: () => pointsRef.current?.anchor ?? null,
    getFocusPoint: () => pointsRef.current?.focus ?? null,
    publishFocus,
  }), [clearSelection, publishFocus]);
  const getActivePointer = useCallback(() => activePointerRef.current, []);
  const subscribe = useCallback((listener: () => void) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const finishActiveSelection = useCallback((event: PointerEvent) => {
    const activePointer = activePointerRef.current;

    if (!activePointer || activePointer.id !== event.pointerId) {
      return false;
    }

    const contentContainer = activePointer.container;

    if (event.type === 'pointerup') {
      adapter.extendFocusAtPoint(contentContainer, event.clientX, event.clientY);
    }

    releaseReaderTouchPointer(contentContainer, event.pointerId);
    activePointerRef.current = null;

    if (adapter.isActive()) {
      publishSelection('selected');
    } else {
      clearSelection();
    }

    event.preventDefault();
    event.stopPropagation();
    return true;
  }, [adapter, clearSelection, publishSelection]);

  useEffect(() => {
    if (!isEnabled) {
      clearSelection();
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const readerElement = readerRef.current;
      const targetElement = event.target instanceof Element ? event.target : null;

      if (targetElement?.closest('[data-reader-selection-ui="true"]')) {
        return;
      }

      if (event.pointerType === 'mouse') {
        setReaderSelectionInput(readerElement, 'mouse');

        if (adapter.isActive()) {
          clearSelection();
        }

        return;
      }

      if (event.pointerType !== 'pen' && event.pointerType !== 'touch') {
        return;
      }

      setReaderSelectionInput(readerElement, 'touch');
      nativeReaderSelectionAdapter.clear();

      if (adapter.isActive()) {
        dismissPointerRef.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        };
        return;
      }

      const contentContainer = contentContainerRef.current;
      const readerContent = targetElement?.closest('.reader-content');

      if (
        !contentContainer
        || !readerContent
        || !contentContainer.contains(readerContent)
      ) {
        if (adapter.isActive()) {
          clearSelection();
        }

        return;
      }

      clearLongPress();
      phaseRef.current = 'pressing';
      pointerCandidateRef.current = {
        container: contentContainer,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
      longPressTimeoutRef.current = window.setTimeout(() => {
        longPressTimeoutRef.current = null;
        const candidate = pointerCandidateRef.current;

        if (!candidate) {
          return;
        }

        const wordSelection = getReaderWordSelectionAtPoint(
          candidate.container,
          candidate.x,
          candidate.y,
        );

        if (!wordSelection) {
          phaseRef.current = 'idle';
          pointerCandidateRef.current = null;
          return;
        }

        pointsRef.current = wordSelection;
        activePointerRef.current = {
          container: candidate.container,
          id: candidate.id,
          x: candidate.x,
          y: candidate.y,
        };
        setReaderTouchPointer(candidate.container, candidate.id);
        nativeReaderSelectionAdapter.clear();
        publishSelection('selecting');
      }, readerTouchLongPressDurationMs);
    };

    const handlePointerMove = (event: PointerEvent) => {
      const dismissPointer = dismissPointerRef.current;

      if (dismissPointer?.id === event.pointerId) {
        if (getReaderTouchPointerDistance(dismissPointer, event) > readerTouchLongPressMovementLimitPx) {
          dismissPointerRef.current = null;
          clearSelection();
        }

        return;
      }

      const candidate = pointerCandidateRef.current;

      if (
        candidate?.id === event.pointerId
        && !activePointerRef.current
        && getReaderTouchPointerDistance(candidate, event) > readerTouchLongPressMovementLimitPx
      ) {
        clearLongPress();
        phaseRef.current = 'idle';
        pointerCandidateRef.current = null;
        return;
      }

      const activePointer = activePointerRef.current;

      if (!activePointer || activePointer.id !== event.pointerId) {
        return;
      }

      activePointer.x = event.clientX;
      activePointer.y = event.clientY;
      adapter.extendFocusAtPoint(
        activePointer.container,
        event.clientX,
        event.clientY,
      );

      event.preventDefault();
      event.stopPropagation();
    };

    const handlePointerEnd = (event: PointerEvent) => {
      const dismissPointer = dismissPointerRef.current;

      if (dismissPointer?.id === event.pointerId) {
        dismissPointerRef.current = null;
        clearSelection();

        if (getReaderTouchPointerDistance(dismissPointer, event) <= readerTouchLongPressMovementLimitPx) {
          event.preventDefault();
          event.stopPropagation();
        }

        return;
      }

      const candidate = pointerCandidateRef.current;

      if (candidate?.id === event.pointerId && !activePointerRef.current) {
        clearLongPress();
        phaseRef.current = 'idle';
        pointerCandidateRef.current = null;
        return;
      }

      if (finishActiveSelection(event)) {
        pointerCandidateRef.current = null;
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (
        activePointerRef.current
        && (phaseRef.current === 'dragging' || phaseRef.current === 'selecting')
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('pointermove', handlePointerMove, true);
    document.addEventListener('pointerup', handlePointerEnd, true);
    document.addEventListener('pointercancel', handlePointerEnd, true);
    document.addEventListener('touchmove', handleTouchMove, {capture: true, passive: false});

    return () => {
      clearLongPress();
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointermove', handlePointerMove, true);
      document.removeEventListener('pointerup', handlePointerEnd, true);
      document.removeEventListener('pointercancel', handlePointerEnd, true);
      document.removeEventListener('touchmove', handleTouchMove, true);
    };
  }, [
    adapter,
    clearLongPress,
    clearSelection,
    contentContainerRef,
    finishActiveSelection,
    isEnabled,
    publishSelection,
    readerRef,
  ]);

  useLayoutEffect(() => {
    clearSelection();
  }, [chapterId, clearSelection, layoutKey]);

  useEffect(() => {
    const handleResize = () => clearSelection();
    const readerElement = readerRef.current;
    const handleScroll = () => {
      if (adapter.isActive() && !activePointerRef.current) {
        clearSelection();
      }
    };
    window.addEventListener('resize', handleResize);
    readerElement?.addEventListener('scroll', handleScroll);

    return () => {
      window.removeEventListener('resize', handleResize);
      readerElement?.removeEventListener('scroll', handleScroll);
    };
  }, [adapter, clearSelection, readerRef]);

  function startHandleDrag(
    handle: 'anchor' | 'focus',
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (event.pointerType === 'mouse' || !pointsRef.current) {
      return;
    }

    const points = pointsRef.current;
    pointsRef.current = handle === 'anchor'
      ? {anchor: points.focus, focus: points.anchor}
      : points;
    activePointerRef.current = {
      container: getReaderTouchSelectionContainer(points.focus),
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    publishSelection('dragging');
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    adapter,
    clearSelection,
    getActivePointer,
    presentation,
    startHandleDrag,
    subscribe,
  };
}
