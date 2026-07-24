import {useCallback, useEffect, useRef, type RefObject} from 'react';

import type {MangaImageActionTarget} from '@/features/reader/models/mangaImageActions';

interface UseMangaImageLongPressInput {
  isEnabled: boolean;
  onOpenMenu: (target: MangaImageActionTarget) => void;
  readerRef: RefObject<HTMLDivElement | null>;
}

interface PendingLongPress {
  activated: boolean;
  pointerId: number;
  startX: number;
  startY: number;
  target: MangaImageActionTarget;
  timerId: number;
}

const longPressDelayMs = 450;
const longPressMovementLimitPx = 10;

export function useMangaImageLongPress({
  isEnabled,
  onOpenMenu,
  readerRef,
}: UseMangaImageLongPressInput) {
  const pendingLongPressRef = useRef<PendingLongPress | null>(null);
  const consumedPointerIdsRef = useRef(new Set<number>());
  const suppressClickRef = useRef(false);
  const suppressClickTimeoutRef = useRef<number | null>(null);

  const isPointerInteractionBlocked = useCallback((pointerId: number) => {
    return consumedPointerIdsRef.current.has(pointerId);
  }, []);

  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        (event.pointerType !== 'touch' && event.pointerType !== 'pen')
        || !event.isPrimary
        || event.button !== 0
      ) {
        cancelPendingLongPress();
        return;
      }

      const target = getMangaImageActionTarget(event.target, readerElement);

      if (!target) {
        cancelPendingLongPress();
        return;
      }

      cancelPendingLongPress();
      const pendingLongPress: PendingLongPress = {
        activated: false,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        target,
        timerId: 0,
      };
      pendingLongPress.timerId = window.setTimeout(() => {
        activateLongPress(pendingLongPress);
      }, longPressDelayMs);
      pendingLongPressRef.current = pendingLongPress;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const pendingLongPress = pendingLongPressRef.current;

      if (!pendingLongPress || pendingLongPress.pointerId !== event.pointerId) {
        return;
      }

      if (pendingLongPress.activated) {
        event.preventDefault();
        return;
      }

      if (
        Math.hypot(
          event.clientX - pendingLongPress.startX,
          event.clientY - pendingLongPress.startY,
        ) > longPressMovementLimitPx
      ) {
        cancelPendingLongPress();
      }
    };

    const handlePointerEnd = (event: PointerEvent) => {
      const pendingLongPress = pendingLongPressRef.current;

      if (!pendingLongPress || pendingLongPress.pointerId !== event.pointerId) {
        return;
      }

      window.clearTimeout(pendingLongPress.timerId);
      pendingLongPressRef.current = null;

      if (!pendingLongPress.activated) {
        return;
      }

      event.preventDefault();
      clearNativeSelection();
      window.setTimeout(() => {
        consumedPointerIdsRef.current.delete(event.pointerId);
      }, 0);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (pendingLongPressRef.current?.activated) {
        event.preventDefault();
      }
    };

    const handleContextMenu = (event: MouseEvent) => {
      const target = getMangaImageActionTarget(event.target, readerElement);

      if (!target) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const pendingLongPress = pendingLongPressRef.current;

      if (pendingLongPress?.target.imageElement === target.imageElement) {
        activateLongPress(pendingLongPress);
        return;
      }

      clearNativeSelection();
      onOpenMenu(target);
    };

    const handleSelectionChange = () => {
      if (pendingLongPressRef.current?.activated) {
        clearNativeSelection();
      }
    };

    const handleSelectStart = (event: Event) => {
      if (pendingLongPressRef.current?.activated) {
        event.preventDefault();
      }
    };

    const handleClick = (event: MouseEvent) => {
      if (!suppressClickRef.current) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      clearClickSuppression();
    };

    readerElement.addEventListener('pointerdown', handlePointerDown, true);
    readerElement.addEventListener('contextmenu', handleContextMenu, true);
    readerElement.addEventListener('click', handleClick, true);
    document.addEventListener('pointermove', handlePointerMove, {capture: true, passive: false});
    document.addEventListener('pointerup', handlePointerEnd, true);
    document.addEventListener('pointercancel', handlePointerEnd, true);
    document.addEventListener('selectionchange', handleSelectionChange);
    document.addEventListener('selectstart', handleSelectStart, true);
    document.addEventListener('touchmove', handleTouchMove, {capture: true, passive: false});

    return () => {
      cancelPendingLongPress();
      clearClickSuppression();
      readerElement.removeEventListener('pointerdown', handlePointerDown, true);
      readerElement.removeEventListener('contextmenu', handleContextMenu, true);
      readerElement.removeEventListener('click', handleClick, true);
      document.removeEventListener('pointermove', handlePointerMove, true);
      document.removeEventListener('pointerup', handlePointerEnd, true);
      document.removeEventListener('pointercancel', handlePointerEnd, true);
      document.removeEventListener('selectionchange', handleSelectionChange);
      document.removeEventListener('selectstart', handleSelectStart, true);
      document.removeEventListener('touchmove', handleTouchMove, true);
    };

    function activateLongPress(pendingLongPress: PendingLongPress) {
      if (pendingLongPressRef.current !== pendingLongPress || pendingLongPress.activated) {
        return;
      }

      pendingLongPress.activated = true;
      consumedPointerIdsRef.current.add(pendingLongPress.pointerId);
      suppressClickRef.current = true;
      suppressClickTimeoutRef.current = window.setTimeout(clearClickSuppression, 1_000);
      clearNativeSelection();
      onOpenMenu(pendingLongPress.target);
    }

    function cancelPendingLongPress() {
      const pendingLongPress = pendingLongPressRef.current;

      if (pendingLongPress) {
        window.clearTimeout(pendingLongPress.timerId);
        pendingLongPressRef.current = null;
      }
    }

    function clearClickSuppression() {
      suppressClickRef.current = false;

      if (suppressClickTimeoutRef.current !== null) {
        window.clearTimeout(suppressClickTimeoutRef.current);
        suppressClickTimeoutRef.current = null;
      }
    }
  }, [isEnabled, onOpenMenu, readerRef]);

  return {isPointerInteractionBlocked};
}

function clearNativeSelection() {
  const selection = document.getSelection();

  if (selection?.rangeCount) {
    selection.removeAllRanges();
  }
}

function getMangaImageActionTarget(
  eventTarget: EventTarget | null,
  readerElement: HTMLDivElement,
): MangaImageActionTarget | null {
  const targetElement = eventTarget instanceof Element ? eventTarget : null;
  const imageElement = targetElement?.closest<HTMLImageElement>('img[data-manga-reader-image="true"]');

  if (!imageElement || !readerElement.contains(imageElement)) {
    return null;
  }

  return {
    imageElement,
    imageUrl: imageElement.dataset.mangaImageUrl!,
    objectUrl: imageElement.currentSrc || imageElement.src,
    pageIndex: Number(imageElement.dataset.mangaPageIndex),
  };
}
