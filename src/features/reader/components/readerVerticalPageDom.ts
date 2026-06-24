import type {PointerEvent} from 'react';

export type ReaderVerticalChapterTurnDirection = 'next' | 'previous';

const readerVerticalChapterTurnDurationMs = 360;

export function clampVerticalPageOffset(offset: number) {
  const pageWidth = window.innerWidth;
  return Math.max(-pageWidth, Math.min(pageWidth, offset));
}

export function pageHtmlContainsElementId(pageHtml: string, id: string) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = pageHtml;
  return Array.from(wrapper.querySelectorAll<HTMLElement>('[id]'))
    .some((element) => element.id === id);
}

export function releaseVerticalPagePointer(event: PointerEvent<HTMLDivElement>) {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
}

export function animateVerticalChapterTurn(
  frameElement: HTMLDivElement,
  direction: ReaderVerticalChapterTurnDirection,
  onTurnStarted: () => void,
) {
  const trackElement = frameElement.querySelector<HTMLElement>('.reader-vertical-page-track');

  if (!trackElement) {
    onTurnStarted();
    return null;
  }

  const overlayElement = document.createElement('div');
  const cloneElement = trackElement.cloneNode(true) as HTMLElement;
  overlayElement.className = 'reader-vertical-chapter-turn-overlay';
  cloneElement.classList.add('reader-vertical-chapter-turn-clone');
  cloneElement.style.transform = 'translate3d(0, 0, 0)';
  overlayElement.appendChild(cloneElement);
  frameElement.appendChild(overlayElement);

  const previousVisibility = trackElement.style.visibility;
  trackElement.style.visibility = 'hidden';
  const offsetPx = (direction === 'next' ? 1 : -1) * Math.max(frameElement.clientWidth, 1);
  const animation = cloneElement.animate([
    {transform: 'translate3d(0, 0, 0)'},
    {transform: `translate3d(${offsetPx}px, 0, 0)`},
  ], {
    duration: readerVerticalChapterTurnDurationMs,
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
