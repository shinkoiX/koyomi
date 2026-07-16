import assert from 'node:assert/strict';
import test from 'node:test';

import {
  appPerformanceEntryNames,
  createAppPerformanceTracker,
} from './appPerformance';

test('measures bootstrap to the first usable home render once', () => {
  const recorder = createRecorder();
  const tracker = createAppPerformanceTracker(recorder);

  tracker.markBootstrapStarted();
  tracker.markBootstrapStarted();
  tracker.markHomeUsable();
  tracker.markHomeUsable();

  assert.deepEqual(recorder.marks, [
    appPerformanceEntryNames.bootstrapStart,
    appPerformanceEntryNames.homeUsable,
  ]);
  assert.deepEqual(recorder.measures, [{
    endMark: appPerformanceEntryNames.homeUsable,
    name: appPerformanceEntryNames.bootstrapToHomeUsable,
    startMark: appPerformanceEntryNames.bootstrapStart,
  }]);
});

test('measures completed spans and discards cancelled spans', () => {
  const recorder = createRecorder();
  const tracker = createAppPerformanceTracker(recorder);
  const completedSpan = tracker.startSpan('completed');
  const cancelledSpan = tracker.startSpan('cancelled');

  completedSpan.complete();
  completedSpan.complete();
  cancelledSpan.cancel();
  cancelledSpan.complete();

  assert.deepEqual(recorder.measures, [{
    endMark: 'completed:1:end',
    name: 'completed',
    startMark: 'completed:1:start',
  }]);
  assert.deepEqual(recorder.clearedMarks, [
    'completed:1:start',
    'completed:1:end',
    'cancelled:2:start',
  ]);
});

function createRecorder() {
  const clearedMarks: string[] = [];
  const marks: string[] = [];
  const measures: Array<{
    endMark: string;
    name: string;
    startMark: string;
  }> = [];

  return {
    clearMarks(name: string) {
      clearedMarks.push(name);
    },
    clearedMarks,
    mark(name: string) {
      marks.push(name);
    },
    marks,
    measure(name: string, startMark: string, endMark: string) {
      measures.push({endMark, name, startMark});
    },
    measures,
  };
}
