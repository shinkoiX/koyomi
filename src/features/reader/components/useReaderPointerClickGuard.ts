import {useRef, type MouseEvent} from 'react';

const pointerClickIgnoreDurationMs = 700;
const pointerClickIgnoreDistancePx = 24;

export function useReaderPointerClickGuard() {
  const ignoredPointerClickRef = useRef<{
    until: number;
    x: number;
    y: number;
  } | null>(null);

  const ignorePointerClick = (clientX: number, clientY: number) => {
    ignoredPointerClickRef.current = {
      until: window.performance.now() + pointerClickIgnoreDurationMs,
      x: clientX,
      y: clientY,
    };
  };

  const shouldIgnorePointerClick = (event: MouseEvent<HTMLElement>) => {
    const ignoredPointerClick = ignoredPointerClickRef.current;

    if (!ignoredPointerClick) {
      return false;
    }

    if (window.performance.now() > ignoredPointerClick.until) {
      ignoredPointerClickRef.current = null;
      return false;
    }

    const distance = Math.hypot(event.clientX - ignoredPointerClick.x, event.clientY - ignoredPointerClick.y);

    if (distance > pointerClickIgnoreDistancePx) {
      return false;
    }

    ignoredPointerClickRef.current = null;
    return true;
  };

  return {
    ignorePointerClick,
    shouldIgnorePointerClick,
  };
}
