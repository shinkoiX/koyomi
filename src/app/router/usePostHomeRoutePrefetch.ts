import {useEffect} from 'react';

import {
  startPostHomePrefetchPerformance,
  type AppPerformanceSpan,
} from '@/app/performance/appPerformance';

import {createCatalogRoutePrefetchTasks} from './catalogRoutePrefetch';
import {shouldStartCatalogPrefetch} from './homeRoutePrefetchPolicy';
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
    const connection = getNetworkConnection();

    if (!shouldStartCatalogPrefetch({
      effectiveType: connection?.effectiveType,
      isHomeReady,
      saveData: connection?.saveData === true,
    })) {
      return;
    }

    let performanceSpan: AppPerformanceSpan | null = null;
    const scheduler = createIdlePrefetchScheduler({
      environment: {
        cancelIdle: cancelBrowserIdle,
        clearTimer: (handle) => window.clearTimeout(handle),
        isVisible: () => document.visibilityState === 'visible',
        now: () => performance.now(),
        requestIdle: scheduleBrowserIdle,
        setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
      },
      onComplete: () => {
        performanceSpan?.complete();
        performanceSpan = null;
      },
    });
    const handleActivity = () => scheduler.notifyActivity();
    const handleVisibilityChange = () => scheduler.notifyVisibilityChange();
    const [primaryTask, ...deferredTasks] = createCatalogRoutePrefetchTasks();
    performanceSpan = startPostHomePrefetchPerformance();
    void primaryTask?.run().catch(() => undefined);
    let secondFrameId: number | null = null;
    const firstFrameId = window.requestAnimationFrame(() => {
      secondFrameId = window.requestAnimationFrame(() => {
        scheduler.notifyActivity();
        scheduler.start(deferredTasks);
      });
    });

    for (const eventName of activityEvents) {
      window.addEventListener(eventName, handleActivity, {capture: true, passive: true});
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      scheduler.cancel();
      performanceSpan?.cancel();
      performanceSpan = null;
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

function getNetworkConnection() {
  return (
    navigator as Navigator & {
      connection?: {
        effectiveType?: string;
        saveData?: boolean;
      };
    }
  ).connection;
}
