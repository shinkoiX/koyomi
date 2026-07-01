import {useCallback, useEffect, useRef, useState} from 'react';

import {
  clampMangaPageZoomState,
  getMangaPageZoomPercent,
  getMangaPageZoomPercentLabel,
  getMangaPageZoomStyle,
  isMangaPageZoomActive,
  mangaPageZoomIdentity,
  panMangaPageZoom,
  zoomMangaPageBy,
  type MangaPageZoomBounds,
  type MangaPageZoomState,
} from '@/features/reader/models/mangaPageZoom';

interface UseMangaReaderPageZoomInput {
  resetKey: string;
}

interface MangaPageZoomMeasurement {
  bounds: MangaPageZoomBounds;
  viewportRect: DOMRect;
}

const wheelZoomDeltaFactor = 0.002;

export function useMangaReaderPageZoom({resetKey}: UseMangaReaderPageZoomInput) {
  const [surfaceElement, setSurfaceElement] = useState<HTMLDivElement | null>(null);
  const [targetElement, setTargetElement] = useState<HTMLImageElement | null>(null);
  const [zoomState, setZoomState] = useState<MangaPageZoomState>(mangaPageZoomIdentity);
  const renderedZoomStateRef = useRef(zoomState);
  const zoomStateRef = useRef(zoomState);

  useEffect(() => {
    renderedZoomStateRef.current = zoomState;
    zoomStateRef.current = zoomState;
  }, [zoomState]);

  const updateZoomState = useCallback((update: (current: MangaPageZoomState) => MangaPageZoomState) => {
    setZoomState((current) => {
      const nextState = update(current);
      zoomStateRef.current = nextState;
      return nextState;
    });
  }, []);

  const measureZoom = useCallback((): MangaPageZoomMeasurement | null => {
    if (!surfaceElement || !targetElement) {
      return null;
    }

    const currentState = renderedZoomStateRef.current;
    const viewportRect = surfaceElement.getBoundingClientRect();
    const targetRect = targetElement.getBoundingClientRect();
    const contentWidth = targetElement.offsetWidth;
    const contentHeight = targetElement.offsetHeight;

    if (viewportRect.width <= 0 || viewportRect.height <= 0 || contentWidth <= 0 || contentHeight <= 0) {
      return null;
    }

    return {
      bounds: {
        contentHeight,
        contentLeft: targetRect.left - viewportRect.left - currentState.offsetX,
        contentTop: targetRect.top - viewportRect.top - currentState.offsetY,
        contentWidth,
        viewportHeight: viewportRect.height,
        viewportWidth: viewportRect.width,
      },
      viewportRect,
    };
  }, [surfaceElement, targetElement]);

  const resetZoom = useCallback(() => {
    zoomStateRef.current = mangaPageZoomIdentity;
    setZoomState(mangaPageZoomIdentity);
  }, []);

  useEffect(() => {
    resetZoom();
  }, [resetKey, resetZoom]);

  const clampZoom = useCallback(() => {
    const measurement = measureZoom();

    if (!measurement) {
      return;
    }

    updateZoomState((current) => clampMangaPageZoomState(current, measurement.bounds));
  }, [measureZoom, updateZoomState]);

  useEffect(() => {
    if (!isMangaPageZoomActive(zoomState)) {
      return;
    }

    window.addEventListener('resize', clampZoom);

    return () => {
      window.removeEventListener('resize', clampZoom);
    };
  }, [clampZoom, zoomState]);

  const zoomByWheel = useCallback((clientX: number, clientY: number, deltaY: number) => {
    const measurement = measureZoom();

    if (!measurement) {
      return false;
    }

    const scaleFactor = Math.exp(-deltaY * wheelZoomDeltaFactor);

    updateZoomState((current) => zoomMangaPageBy(
      current,
      measurement.bounds,
      {
        x: clientX - measurement.viewportRect.left,
        y: clientY - measurement.viewportRect.top,
      },
      scaleFactor,
    ));
    return true;
  }, [measureZoom, updateZoomState]);

  const panBy = useCallback((deltaX: number, deltaY: number) => {
    const measurement = measureZoom();

    if (!measurement || !isMangaPageZoomActive(zoomStateRef.current)) {
      return false;
    }

    updateZoomState((current) => panMangaPageZoom(current, measurement.bounds, deltaX, deltaY));
    return true;
  }, [measureZoom, updateZoomState]);

  const pinchZoomAt = useCallback((
    clientX: number,
    clientY: number,
    scaleFactor: number,
    deltaX: number,
    deltaY: number,
  ) => {
    const measurement = measureZoom();

    if (!measurement) {
      return false;
    }

    updateZoomState((current) => {
      const pannedState = isMangaPageZoomActive(current)
        ? panMangaPageZoom(current, measurement.bounds, deltaX, deltaY)
        : current;

      return zoomMangaPageBy(
        pannedState,
        measurement.bounds,
        {
          x: clientX - measurement.viewportRect.left,
          y: clientY - measurement.viewportRect.top,
        },
        scaleFactor,
      );
    });
    return true;
  }, [measureZoom, updateZoomState]);

  return {
    getZoomStyle: () => getMangaPageZoomStyle(zoomState),
    isZoomed: () => isMangaPageZoomActive(zoomStateRef.current),
    panBy,
    pinchZoomAt,
    resetZoom,
    setZoomSurfaceElement: setSurfaceElement,
    setZoomTargetElement: setTargetElement,
    zoomPercent: getMangaPageZoomPercent(zoomState.scale),
    zoomPercentLabel: getMangaPageZoomPercentLabel(zoomState.scale),
    zoomByWheel,
  };
}

export function useMangaReaderNativeZoomBlocker(frameElement: HTMLDivElement | null) {
  useEffect(() => {
    if (!frameElement) {
      return;
    }

    const preventMultiTouchZoom = (event: TouchEvent) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    };
    const preventGestureZoom = (event: Event) => {
      event.preventDefault();
    };
    const preventCtrlWheelZoom = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
      }
    };
    const listenerOptions = {passive: false};
    const wheelListenerOptions = {capture: true, passive: false};

    frameElement.addEventListener('wheel', preventCtrlWheelZoom, wheelListenerOptions);
    frameElement.addEventListener('touchstart', preventMultiTouchZoom, listenerOptions);
    frameElement.addEventListener('touchmove', preventMultiTouchZoom, listenerOptions);
    frameElement.addEventListener('gesturestart', preventGestureZoom, listenerOptions);
    frameElement.addEventListener('gesturechange', preventGestureZoom, listenerOptions);

    return () => {
      frameElement.removeEventListener('wheel', preventCtrlWheelZoom, wheelListenerOptions);
      frameElement.removeEventListener('touchstart', preventMultiTouchZoom);
      frameElement.removeEventListener('touchmove', preventMultiTouchZoom);
      frameElement.removeEventListener('gesturestart', preventGestureZoom);
      frameElement.removeEventListener('gesturechange', preventGestureZoom);
    };
  }, [frameElement]);
}
