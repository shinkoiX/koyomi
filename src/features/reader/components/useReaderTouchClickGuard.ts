import {useRef, type MouseEvent, type PointerEvent} from 'react';

export const readerTouchTapMovementLimitPx = 36;

const touchClickIgnoreDurationMs = 700;
const touchClickIgnoreDistancePx = 24;

export function useReaderTouchClickGuard() {
  const ignoredTouchClickRef = useRef<{
    until: number;
    x: number;
    y: number;
  } | null>(null);

  const ignoreTouchClick = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') {
      return;
    }

    ignoredTouchClickRef.current = {
      until: window.performance.now() + touchClickIgnoreDurationMs,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const shouldIgnoreTouchClick = (event: MouseEvent<HTMLElement>) => {
    const ignoredTouchClick = ignoredTouchClickRef.current;

    if (!ignoredTouchClick) {
      return false;
    }

    if (window.performance.now() > ignoredTouchClick.until) {
      ignoredTouchClickRef.current = null;
      return false;
    }

    const distance = Math.hypot(event.clientX - ignoredTouchClick.x, event.clientY - ignoredTouchClick.y);

    if (distance > touchClickIgnoreDistancePx) {
      return false;
    }

    ignoredTouchClickRef.current = null;
    return true;
  };

  return {
    ignoreTouchClick,
    shouldIgnoreTouchClick,
  };
}
