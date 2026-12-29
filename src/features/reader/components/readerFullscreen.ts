import type {MouseEvent} from 'react';

import {isRunningInStandaloneDisplayMode} from '@/app/pwa/standaloneDisplayMode';
import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
} from './readerPageTurnPointer';

let activeReaderFullscreenTarget: HTMLElement | null = null;
let hasFullscreenChangeListener = false;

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

  const isReaderElementFullscreen =
    fullscreenElement === fullscreenTarget || fullscreenTarget.contains(fullscreenElement);
  const isDocumentFullscreenForReader =
    activeReaderFullscreenTarget === fullscreenTarget &&
    fullscreenElement === document.documentElement;

  if (!isReaderElementFullscreen && !isDocumentFullscreenForReader) {
    return;
  }

  activeReaderFullscreenTarget = null;
  void document.exitFullscreen().catch(() => undefined);
}

export function resolveReaderFullscreenRequestTarget(
  fullscreenTarget: HTMLElement | null,
  rootElement: HTMLElement | null = typeof document === 'undefined' ? null : document.documentElement,
) {
  if (!fullscreenTarget) {
    return null;
  }

  if (rootElement && typeof rootElement.requestFullscreen === 'function') {
    return rootElement;
  }

  return fullscreenTarget;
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
    activeReaderFullscreenTarget = null;
    void document.exitFullscreen().catch(() => undefined);
    return;
  }

  const requestTarget = resolveReaderFullscreenRequestTarget(fullscreenTarget);

  if (!document.fullscreenEnabled || !requestTarget || typeof requestTarget.requestFullscreen !== 'function') {
    return;
  }

  ensureFullscreenChangeListener();
  activeReaderFullscreenTarget = fullscreenTarget;
  void requestTarget.requestFullscreen().catch(() => {
    if (activeReaderFullscreenTarget === fullscreenTarget) {
      activeReaderFullscreenTarget = null;
    }
  });
}

function ensureFullscreenChangeListener() {
  if (hasFullscreenChangeListener || typeof document === 'undefined') {
    return;
  }

  hasFullscreenChangeListener = true;
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      activeReaderFullscreenTarget = null;
    }
  });
}
