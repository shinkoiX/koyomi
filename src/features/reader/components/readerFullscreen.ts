import type {MouseEvent} from 'react';

import {isRunningInStandaloneDisplayMode} from '@/app/pwa/standaloneDisplayMode';
import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
} from './readerPageTurnPointer';

export function handleReaderCenterDoubleClick(
  event: MouseEvent<HTMLElement>,
  enabled: boolean,
  fullscreenTarget: HTMLElement | null,
) {
  if (!enabled || isRunningInStandaloneDisplayMode() || !isReaderCenterDoubleClickTarget(event)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  toggleReaderFullscreen(fullscreenTarget);
}

export function exitReaderFullscreen(fullscreenTarget: HTMLElement | null) {
  const fullscreenElement = document.fullscreenElement;

  if (!fullscreenElement || !fullscreenTarget) {
    return;
  }

  if (fullscreenElement !== fullscreenTarget && !fullscreenTarget.contains(fullscreenElement)) {
    return;
  }

  void document.exitFullscreen().catch(() => undefined);
}

function isReaderCenterDoubleClickTarget(event: MouseEvent<HTMLElement>) {
  const targetElement = event.target instanceof Element ? event.target : null;

  return !isReaderPageTurnControlTarget(targetElement) &&
    getReaderPageTurnPointerZone(event.clientX) === 'center';
}

function toggleReaderFullscreen(fullscreenTarget: HTMLElement | null) {
  if (!fullscreenTarget) {
    return;
  }

  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined);
    return;
  }

  if (!document.fullscreenEnabled || typeof fullscreenTarget.requestFullscreen !== 'function') {
    return;
  }

  void fullscreenTarget.requestFullscreen().catch(() => undefined);
}
