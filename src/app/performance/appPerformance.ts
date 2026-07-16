export const appPerformanceEntryNames = {
  bootstrapStart: 'koyomi:bootstrap-start',
  bootstrapToHomeUsable: 'koyomi:bootstrap-to-home-usable',
  homeCatalogRequest: 'koyomi:home-catalog-request',
  homeUsable: 'koyomi:home-usable',
  postHomePrefetch: 'koyomi:post-home-prefetch',
} as const;

interface AppPerformanceRecorder {
  clearMarks(name: string): void;
  mark(name: string): void;
  measure(name: string, startMark: string, endMark: string): void;
}

export interface AppPerformanceSpan {
  cancel(): void;
  complete(): void;
}

export function createAppPerformanceTracker(
  recorder: AppPerformanceRecorder | null,
) {
  let bootstrapStarted = false;
  let homeUsable = false;
  let spanSequence = 0;

  return {
    markBootstrapStarted() {
      if (!recorder || bootstrapStarted) {
        return;
      }

      bootstrapStarted = true;
      recorder.mark(appPerformanceEntryNames.bootstrapStart);
    },
    markHomeUsable() {
      if (!recorder || homeUsable) {
        return;
      }

      homeUsable = true;
      recorder.mark(appPerformanceEntryNames.homeUsable);

      if (bootstrapStarted) {
        recorder.measure(
          appPerformanceEntryNames.bootstrapToHomeUsable,
          appPerformanceEntryNames.bootstrapStart,
          appPerformanceEntryNames.homeUsable,
        );
      }
    },
    startSpan(name: string): AppPerformanceSpan {
      if (!recorder) {
        return noOpPerformanceSpan;
      }

      spanSequence += 1;
      const markPrefix = `${name}:${spanSequence}`;
      const startMark = `${markPrefix}:start`;
      const endMark = `${markPrefix}:end`;
      let isActive = true;
      recorder.mark(startMark);

      return {
        cancel() {
          if (!isActive) {
            return;
          }

          isActive = false;
          recorder.clearMarks(startMark);
        },
        complete() {
          if (!isActive) {
            return;
          }

          isActive = false;
          recorder.mark(endMark);
          recorder.measure(name, startMark, endMark);
          recorder.clearMarks(startMark);
          recorder.clearMarks(endMark);
        },
      };
    },
  };
}

const noOpPerformanceSpan: AppPerformanceSpan = {
  cancel() {},
  complete() {},
};
const appPerformanceTracker = createAppPerformanceTracker(
  typeof performance === 'undefined' ? null : performance,
);

export function markAppBootstrapStarted() {
  appPerformanceTracker.markBootstrapStarted();
}

export function markHomeUsable() {
  appPerformanceTracker.markHomeUsable();
}

export function startHomeCatalogRequestPerformance() {
  return appPerformanceTracker.startSpan(
    appPerformanceEntryNames.homeCatalogRequest,
  );
}

export function startPostHomePrefetchPerformance() {
  return appPerformanceTracker.startSpan(
    appPerformanceEntryNames.postHomePrefetch,
  );
}
