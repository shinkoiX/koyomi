import type {CSSProperties} from 'react';

export const mangaPageZoomMinScale = 1;
export const mangaPageZoomMaxScale = 4;
export const mangaPageZoomSnapToIdentityThreshold = 1.02;

export interface MangaPageZoomState {
  offsetX: number;
  offsetY: number;
  scale: number;
}

export interface MangaPageZoomBounds {
  contentHeight: number;
  contentLeft: number;
  contentTop: number;
  contentWidth: number;
  viewportHeight: number;
  viewportWidth: number;
}

export interface MangaPageZoomPoint {
  x: number;
  y: number;
}

export const mangaPageZoomIdentity: MangaPageZoomState = {
  offsetX: 0,
  offsetY: 0,
  scale: mangaPageZoomMinScale,
};

export function clampMangaPageZoomScale(scale: number) {
  return Math.min(Math.max(scale, mangaPageZoomMinScale), mangaPageZoomMaxScale);
}

export function snapMangaPageZoomScale(currentScale: number, nextScale: number) {
  const clampedScale = clampMangaPageZoomScale(nextScale);

  return currentScale > mangaPageZoomSnapToIdentityThreshold && clampedScale <= mangaPageZoomSnapToIdentityThreshold
    ? mangaPageZoomMinScale
    : clampedScale;
}

export function getMangaPageZoomPercent(scale: number) {
  return Math.round(clampMangaPageZoomScale(scale) * 100);
}

export function getMangaPageZoomPercentLabel(scale: number) {
  return `${getMangaPageZoomPercent(scale)}%`;
}

export function isMangaPageZoomActive(state: MangaPageZoomState) {
  return state.scale > mangaPageZoomMinScale;
}

export function clampMangaPageZoomState(
  state: MangaPageZoomState,
  bounds: MangaPageZoomBounds,
): MangaPageZoomState {
  const scale = clampMangaPageZoomScale(state.scale);

  if (scale === mangaPageZoomMinScale || bounds.contentWidth <= 0 || bounds.contentHeight <= 0) {
    return mangaPageZoomIdentity;
  }

  return {
    offsetX: clampMangaPageZoomAxis(
      state.offsetX,
      bounds.contentLeft,
      bounds.contentWidth,
      bounds.viewportWidth,
      scale,
    ),
    offsetY: clampMangaPageZoomAxis(
      state.offsetY,
      bounds.contentTop,
      bounds.contentHeight,
      bounds.viewportHeight,
      scale,
    ),
    scale,
  };
}

export function zoomMangaPageAt(
  state: MangaPageZoomState,
  bounds: MangaPageZoomBounds,
  anchor: MangaPageZoomPoint,
  nextScale: number,
): MangaPageZoomState {
  const scale = snapMangaPageZoomScale(state.scale, nextScale);

  if (scale === mangaPageZoomMinScale) {
    return mangaPageZoomIdentity;
  }

  const contentAnchorX = (anchor.x - bounds.contentLeft - state.offsetX) / state.scale;
  const contentAnchorY = (anchor.y - bounds.contentTop - state.offsetY) / state.scale;

  return clampMangaPageZoomState({
    offsetX: anchor.x - bounds.contentLeft - contentAnchorX * scale,
    offsetY: anchor.y - bounds.contentTop - contentAnchorY * scale,
    scale,
  }, bounds);
}

export function zoomMangaPageBy(
  state: MangaPageZoomState,
  bounds: MangaPageZoomBounds,
  anchor: MangaPageZoomPoint,
  scaleFactor: number,
): MangaPageZoomState {
  return zoomMangaPageAt(state, bounds, anchor, state.scale * scaleFactor);
}

export function panMangaPageZoom(
  state: MangaPageZoomState,
  bounds: MangaPageZoomBounds,
  deltaX: number,
  deltaY: number,
): MangaPageZoomState {
  return clampMangaPageZoomState({
    offsetX: state.offsetX + deltaX,
    offsetY: state.offsetY + deltaY,
    scale: state.scale,
  }, bounds);
}

export function getMangaPageZoomStyle(state: MangaPageZoomState): CSSProperties {
  if (!isMangaPageZoomActive(state)) {
    return {};
  }

  return {
    cursor: 'grab',
    transform: `matrix(${state.scale}, 0, 0, ${state.scale}, ${state.offsetX}, ${state.offsetY})`,
    transformOrigin: '0 0',
    willChange: 'transform',
  };
}

function clampMangaPageZoomAxis(
  offset: number,
  contentStart: number,
  contentSize: number,
  viewportSize: number,
  scale: number,
) {
  const scaledContentSize = contentSize * scale;

  if (scaledContentSize <= viewportSize) {
    return (viewportSize - scaledContentSize) / 2 - contentStart;
  }

  return Math.min(
    -contentStart,
    Math.max(viewportSize - contentStart - scaledContentSize, offset),
  );
}
