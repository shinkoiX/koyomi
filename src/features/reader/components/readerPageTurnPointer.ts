import type {MouseEvent} from 'react';

export type ReaderPageTurnPointerZone = 'center' | 'left' | 'right';

const pageTurnCursors = {
  left: buildPageTurnCursor('M14 6l-6 6 6 6', 'w-resize'),
  center: 'pointer',
  right: buildPageTurnCursor('M10 6l6 6-6 6', 'e-resize'),
};

const readerPageTurnSideZoneRatio = 0.35;

export function getReaderPageTurnPointerZone(clientX: number, viewportWidth = window.innerWidth): ReaderPageTurnPointerZone {
  const centerStart = viewportWidth * readerPageTurnSideZoneRatio;
  const centerEnd = viewportWidth * (1 - readerPageTurnSideZoneRatio);

  if (clientX >= centerStart && clientX <= centerEnd) {
    return 'center';
  }

  return clientX < centerStart ? 'left' : 'right';
}

export function isReaderPageTurnControlTarget(target: EventTarget | null) {
  return target instanceof Element
    && target.closest('a, button, input, [role="button"], [data-reader-translation-ui="true"]') !== null;
}

export function updateReaderPageTurnHoverCursor(event: MouseEvent<HTMLElement>) {
  const targetElement = document.elementFromPoint(event.clientX, event.clientY);

  if (isReaderPageTurnControlTarget(targetElement)) {
    resetReaderPageTurnHoverCursor(event);
    return;
  }

  event.currentTarget.style.cursor = pageTurnCursors[getReaderPageTurnPointerZone(event.clientX)];
}

export function resetReaderPageTurnHoverCursor(event: MouseEvent<HTMLElement>) {
  event.currentTarget.style.cursor = 'default';
}

function buildPageTurnCursor(pathData: string, fallbackCursor: string) {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">',
    `<path d="${pathData}" fill="none" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${pathData}" fill="none" stroke="black" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    '</svg>',
  ].join('');

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, ${fallbackCursor}`;
}
