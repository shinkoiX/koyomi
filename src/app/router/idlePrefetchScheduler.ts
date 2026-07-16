export interface IdlePrefetchTask {
  id: string;
  run: () => Promise<void>;
}

interface IdlePrefetchSchedulerEnvironment {
  cancelIdle: (handle: number) => void;
  clearTimer: (handle: number) => void;
  isVisible: () => boolean;
  now: () => number;
  requestIdle: (callback: () => void) => number;
  setTimer: (callback: () => void, delayMs: number) => number;
}

export function createIdlePrefetchScheduler({
  environment,
  onComplete = () => undefined,
  quietPeriodMs = 1200,
}: {
  environment: IdlePrefetchSchedulerEnvironment;
  onComplete?: () => void;
  quietPeriodMs?: number;
}) {
  let blockedUntil = 0;
  let idleHandle: number | null = null;
  let isCancelled = false;
  let isRunning = false;
  let isStarted = false;
  let nextTaskIndex = 0;
  let tasks: IdlePrefetchTask[] = [];
  let timerHandle: number | null = null;

  function cancelIdle() {
    if (idleHandle !== null) {
      environment.cancelIdle(idleHandle);
      idleHandle = null;
    }
  }

  function clearTimer() {
    if (timerHandle !== null) {
      environment.clearTimer(timerHandle);
      timerHandle = null;
    }
  }

  function clearScheduledWork() {
    cancelIdle();
    clearTimer();
  }

  function scheduleNextTask() {
    if (
      isCancelled
      || !isStarted
      || isRunning
      || nextTaskIndex >= tasks.length
      || !environment.isVisible()
    ) {
      return;
    }

    clearScheduledWork();
    const remainingQuietTime = blockedUntil - environment.now();

    if (remainingQuietTime > 0) {
      timerHandle = environment.setTimer(() => {
        timerHandle = null;
        scheduleNextTask();
      }, remainingQuietTime);
      return;
    }

    idleHandle = environment.requestIdle(() => {
      idleHandle = null;
      void runNextTask();
    });
  }

  async function runNextTask() {
    if (isCancelled || !environment.isVisible() || blockedUntil > environment.now()) {
      scheduleNextTask();
      return;
    }

    const task = tasks[nextTaskIndex];

    if (!task) {
      return;
    }

    isRunning = true;

    try {
      await task.run();
    } catch {
      // Prefetch failures never replace route-owned loading and error handling.
    } finally {
      isRunning = false;
      nextTaskIndex += 1;

      if (!isCancelled && nextTaskIndex >= tasks.length) {
        onComplete();
      }
      scheduleNextTask();
    }
  }

  return {
    cancel() {
      isCancelled = true;
      clearScheduledWork();
    },
    notifyActivity() {
      blockedUntil = environment.now() + quietPeriodMs;
      clearScheduledWork();
      scheduleNextTask();
    },
    notifyVisibilityChange() {
      clearScheduledWork();
      scheduleNextTask();
    },
    start(nextTasks: IdlePrefetchTask[]) {
      if (isCancelled || isStarted) {
        return;
      }

      isStarted = true;
      tasks = nextTasks;
      scheduleNextTask();
    },
  };
}
