export type ReaderPageLayoutPriority = 'normal' | 'preload' | 'restore';

export interface ReaderPaginationScheduledTask {
  cancel: () => void;
}

export interface ReaderPaginationSchedulerHost {
  cancelAnimationFrame: (handle: number) => void;
  cancelIdleCallback?: (handle: number) => void;
  requestAnimationFrame: (callback: (timestamp: number) => void) => number;
  requestIdleCallback?: (
    callback: (deadline: {timeRemaining: () => number}) => void,
    options: {timeout: number},
  ) => number;
}

const paginationFrameBudgetsMs: Record<ReaderPageLayoutPriority, number> = {
  normal: 7,
  preload: 4,
  restore: 10,
};
const preloadIdleTimeoutMs = 120;

export function getReaderPaginationFrameBudgetMs(priority: ReaderPageLayoutPriority) {
  return paginationFrameBudgetsMs[priority];
}

export function scheduleReaderPaginationTask(
  priority: ReaderPageLayoutPriority,
  task: (budgetMs: number) => void,
  host: ReaderPaginationSchedulerHost = getBrowserSchedulerHost(),
): ReaderPaginationScheduledTask {
  const budgetMs = getReaderPaginationFrameBudgetMs(priority);

  if (priority === 'preload' && host.requestIdleCallback && host.cancelIdleCallback) {
    const idleHandle = host.requestIdleCallback((deadline) => {
      task(Math.min(budgetMs, Math.max(1, deadline.timeRemaining())));
    }, {timeout: preloadIdleTimeoutMs});

    return {
      cancel: () => host.cancelIdleCallback?.(idleHandle),
    };
  }

  const frameHandle = host.requestAnimationFrame(() => task(budgetMs));

  return {
    cancel: () => host.cancelAnimationFrame(frameHandle),
  };
}

export function getReaderPaginationPriorityRank(priority: ReaderPageLayoutPriority) {
  switch (priority) {
    case 'restore':
      return 2;
    case 'normal':
      return 1;
    case 'preload':
      return 0;
  }
}

function getBrowserSchedulerHost(): ReaderPaginationSchedulerHost {
  return {
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    cancelIdleCallback: typeof window.cancelIdleCallback === 'function'
      ? window.cancelIdleCallback.bind(window)
      : undefined,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    requestIdleCallback: typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback.bind(window)
      : undefined,
  };
}
