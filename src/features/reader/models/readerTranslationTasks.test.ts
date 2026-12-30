import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildReaderTranslationTargetKey,
  clampReaderTranslationRailTop,
  formatReaderTranslationBookmarkMeta,
  formatReaderTranslationElapsed,
  formatReaderTranslationTaskLabel,
  formatReaderTranslationTaskStatus,
  shouldRemoveTranslationTaskOnDialogClose,
  trimReaderTranslationTasks,
  type ReaderTranslationTask,
} from './readerTranslationTasks';

const statusLabels = {
  failedShort: 'Failed',
  readyShort: 'Ready',
  thinkingLoading: 'Thinking',
  translatingLoading: 'Translating',
};

function createTask(overrides: Partial<ReaderTranslationTask> = {}): ReaderTranslationTask {
  return {
    createdAt: 1_000,
    elapsedMs: null,
    errorMessage: null,
    id: 'task-1',
    label: 'Page 1',
    model: 'gpt-5',
    request: null,
    sourceKind: 'mangaImage',
    startedAt: 1_000,
    status: 'streaming',
    targetKey: 'manga:book-1:vol-1:0:single:rightToLeft:nocover',
    text: '',
    thinkingText: '',
    ...overrides,
  };
}

test('builds deterministic target keys and readable labels for manga pages and text selections', () => {
  const mangaRequest = {
    bookId: 'book-1',
    mangaImage: {
      doublePageIncludesCover: false,
      pageIndex: 49,
      pageLayout: 'single' as const,
      pageTurnDirection: 'rightToLeft' as const,
      volumeId: 'vol-10',
    },
    selectedText: '',
  };
  const longTextRequest = {
    bookId: 'book-2',
    selectedText: '  静かな夜明けの光が薄いカーテンを通り抜け、窓辺の机を照らしていた  ',
  };

  assert.equal(
    buildReaderTranslationTargetKey(mangaRequest),
    'manga:book-1:vol-10:49:single:rightToLeft:nocover',
  );
  assert.equal(
    formatReaderTranslationTaskLabel(mangaRequest, {
      fallbackTitle: 'Translation',
      pageLabel: (page) => `Page ${page}`,
    }),
    'Page 50',
  );
  assert.equal(
    formatReaderTranslationTaskLabel(longTextRequest, {
      fallbackTitle: 'Translation',
      pageLabel: (page) => `Page ${page}`,
    }),
    '静かな夜明けの光が薄いカーテンを通り抜け、窓…',
  );
  assert.equal(
    formatReaderTranslationTaskLabel(
      {bookId: 'book-2', selectedText: '  静かな夜明け  '},
      {fallbackTitle: 'Translation', pageLabel: (page) => `Page ${page}`},
    ),
    '静かな夜明け',
  );
});

test('formats elapsed timers and live stage statuses', () => {
  assert.equal(formatReaderTranslationElapsed(4_260), '4.3s');
  assert.equal(formatReaderTranslationElapsed(-5), '0.0s');

  assert.equal(
    formatReaderTranslationTaskStatus(
      createTask({startedAt: 1_000, status: 'streaming', thinkingText: 'step 1'}),
      3_400,
      statusLabels,
    ),
    'Thinking · 2.4s',
  );
  assert.equal(
    formatReaderTranslationTaskStatus(
      createTask({startedAt: 1_000, status: 'streaming', text: 'Hello', thinkingText: 'step 1'}),
      5_100,
      statusLabels,
    ),
    'Translating · 4.1s',
  );
  assert.equal(
    formatReaderTranslationTaskStatus(
      createTask({elapsedMs: 6_820, status: 'ready', text: 'Done'}),
      9_000,
      statusLabels,
    ),
    'Ready · 6.8s',
  );
  assert.equal(
    formatReaderTranslationTaskStatus(
      createTask({status: 'error', errorMessage: 'Timeout'}),
      9_000,
      statusLabels,
    ),
    'Failed',
  );
  assert.equal(
    formatReaderTranslationBookmarkMeta(
      createTask({startedAt: 1_000, status: 'streaming'}),
      3_400,
      'Failed',
    ),
    '2.4s',
  );
  assert.equal(
    formatReaderTranslationBookmarkMeta(
      createTask({elapsedMs: 6_820, status: 'ready'}),
      9_000,
      'Failed',
    ),
    '6.8s',
  );
  assert.equal(
    formatReaderTranslationBookmarkMeta(
      createTask({status: 'error'}),
      9_000,
      'Failed',
    ),
    'Failed',
  );
});

test('removes completed or failed tasks after viewing while keeping in-progress tasks pinned', () => {
  assert.equal(shouldRemoveTranslationTaskOnDialogClose(createTask({status: 'streaming'})), false);
  assert.equal(shouldRemoveTranslationTaskOnDialogClose(createTask({status: 'ready'})), true);
  assert.equal(shouldRemoveTranslationTaskOnDialogClose(createTask({status: 'error'})), true);
  assert.equal(shouldRemoveTranslationTaskOnDialogClose(createTask({status: 'notice'})), true);
});

test('clamps dragged bookmark rail top within visible viewport bounds', () => {
  assert.equal(clampReaderTranslationRailTop(240.4, 90, 844, 16, 20), 240);
  assert.equal(clampReaderTranslationRailTop(-40, 90, 844, 16, 20), 16);
  assert.equal(clampReaderTranslationRailTop(900, 90, 844, 16, 20), 734);
  assert.equal(clampReaderTranslationRailTop(Number.NaN, 90, 844, 16, 20), 16);
});

test('evicts oldest finished tasks first while protecting active streaming and open tasks', () => {
  const tasks = [
    createTask({id: 'oldest-ready-open', status: 'ready'}),
    createTask({id: 'old-stream', status: 'streaming'}),
    createTask({id: 'mid-ready', status: 'ready'}),
    createTask({id: 'newest-stream', status: 'streaming'}),
  ];

  const trimmed = trimReaderTranslationTasks(tasks, 3, 'oldest-ready-open');
  assert.deepEqual(trimmed.evictedIds, ['mid-ready']);
  assert.deepEqual(
    trimmed.tasks.map((task) => task.id),
    ['oldest-ready-open', 'old-stream', 'newest-stream'],
  );
});
