import {useEffect} from 'react';

import {createCatalogRoutePrefetchTasks} from './catalogRoutePrefetch';
import {createIdlePrefetchScheduler} from './idlePrefetchScheduler';

const activityEvents = [
  'input',
  'keydown',
  'pointerdown',
  'scroll',
  'touchstart',
  'wheel',
] as const;
const idleFallbackDelayMs = 1000;
const fallbackIdleHandles = new Set<number>();

export function usePostHomeRoutePrefetch(
  isHomeReady: boolean,
  prefetchVersion: number,
) {
  useEffect(() => {
    if (!isHomeReady || shouldRespectDataSaver()) {
      return;
    }

    const scheduler = createIdlePrefetchScheduler({
      environment: {
        cancelIdle: cancelBrowserIdle,
        clearTimer: (handle) => window.clearTimeout(handle),
        isVisible: () => document.visibilityState === 'visible',
        now: () => performance.now(),
        requestIdle: scheduleBrowserIdle,
        setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
      },
    });
    const handleActivity = () => scheduler.notifyActivity();
    const handleVisibilityChange = () => scheduler.notifyVisibilityChange();
    let secondFrameId: number | null = null;
    const firstFrameId = window.requestAnimationFrame(() => {
      secondFrameId = window.requestAnimationFrame(() => {
        scheduler.notifyActivity();
        scheduler.start(createCatalogRoutePrefetchTasks());
      });
    });

    for (const eventName of activityEvents) {
      window.addEventListener(eventName, handleActivity, {capture: true, passive: true});
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      scheduler.cancel();
      window.cancelAnimationFrame(firstFrameId);

      if (secondFrameId !== null) {
        window.cancelAnimationFrame(secondFrameId);
      }

      for (const eventName of activityEvents) {
        window.removeEventListener(eventName, handleActivity, true);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isHomeReady, prefetchVersion]);
}

function scheduleBrowserIdle(callback: () => void) {
  if (typeof window.requestIdleCallback === 'function') {
    return window.requestIdleCallback(callback);
  }

  const handle = window.setTimeout(() => {
    fallbackIdleHandles.delete(handle);
    callback();
  }, idleFallbackDelayMs);

  fallbackIdleHandles.add(handle);
  return handle;
}

function cancelBrowserIdle(handle: number) {
  if (fallbackIdleHandles.delete(handle)) {
    window.clearTimeout(handle);
    return;
  }

  window.cancelIdleCallback(handle);
}

function shouldRespectDataSaver() {
  const connection = (
    navigator as Navigator & {connection?: {saveData?: boolean}}
  ).connection;

  return connection?.saveData === true;
}
