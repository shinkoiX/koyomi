import type {PointerEvent} from 'react';

import {
  getReaderPageFlowSign,
  type ReaderPageFlow,
} from '@/features/reader/models/readerPageFlow';

export type ReaderChapterTurnDirection = 'next' | 'previous';

const readerChapterTurnDurationMs = 360;

export function clampReaderPageOffset(offset: number) {
  const pageWidth = window.innerWidth;
  return Math.max(-pageWidth, Math.min(pageWidth, offset));
}

export function snapReaderPageOffsetToDevicePixel(
  offsetPx: number,
  devicePixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio,
) {
  if (!Number.isFinite(offsetPx)) {
    return 0;
  }

  const normalizedRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
  const snappedOffsetPx = Math.round(offsetPx * normalizedRatio) / normalizedRatio;

  return Object.is(snappedOffsetPx, -0) ? 0 : snappedOffsetPx;
}

export function pageHtmlContainsElementId(pageHtml: string, id: string) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = pageHtml;
  return Array.from(wrapper.querySelectorAll<HTMLElement>('[id]'))
    .some((element) => element.id === id);
}

export function releaseReaderPagePointer(event: PointerEvent<HTMLDivElement>) {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
}

export function animateReaderChapterTurn(
  frameElement: HTMLDivElement,
  flow: ReaderPageFlow,
  direction: ReaderChapterTurnDirection,
  onTurnStarted: () => void,
) {
  const trackElement = frameElement.querySelector<HTMLElement>('.reader-page-track');

  if (!trackElement) {
    onTurnStarted();
    return null;
  }

  const overlayElement = document.createElement('div');
  const cloneElement = trackElement.cloneNode(true) as HTMLElement;
  overlayElement.className = 'reader-chapter-turn-overlay';
  cloneElement.classList.add('reader-chapter-turn-clone');
  cloneElement.style.transform = 'translate3d(0, 0, 0)';
  overlayElement.appendChild(cloneElement);
  frameElement.appendChild(overlayElement);

  const previousVisibility = trackElement.style.visibility;
  trackElement.style.visibility = 'hidden';
  const offsetPx = (direction === 'next' ? 1 : -1) * getReaderPageFlowSign(flow) * Math.max(frameElement.clientWidth, 1);
  const animation = cloneElement.animate([
    {transform: 'translate3d(0, 0, 0)'},
    {transform: `translate3d(${offsetPx}px, 0, 0)`},
  ], {
    duration: readerChapterTurnDurationMs,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  });
  let hasStartedTurn = false;
  const startTurn = () => {
    if (hasStartedTurn) {
      return;
    }

    hasStartedTurn = true;
    onTurnStarted();
  };
  const startFrameId = window.requestAnimationFrame(startTurn);

  animation.onfinish = () => {
    window.cancelAnimationFrame(startFrameId);

    if (trackElement.isConnected) {
      trackElement.style.visibility = previousVisibility;
    }

    overlayElement.remove();
  };
  animation.oncancel = animation.onfinish;
  return animation;
}
