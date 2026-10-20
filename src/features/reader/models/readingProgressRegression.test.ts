import assert from 'node:assert/strict';
import test from 'node:test';

import type {ReaderBookPayload, ReadingProgress} from '@/features/library/models/types';
import {getReadingProgressRestoreDecision} from './readingProgressRestore';
import {createReadingProgressSaveQueue} from './readingProgressSaveQueue';

test('finishes text progress restoration when a saved chapter no longer exists', () => {
  const progress = createReadingProgress({chapterId: 'removed-chapter'});
  const readerData = createReaderBookPayload({selectedChapterId: 'chapter-1'});

  assert.equal(getReadingProgressRestoreDecision(progress, readerData), 'discard');
});

test('ignores saved progress from a different content revision', () => {
  const progress = createReadingProgress({contentRevision: 'old-revision'});
  const readerData = createReaderBookPayload({contentRevision: 'current-revision'});

  assert.equal(getReadingProgressRestoreDecision(progress, readerData), 'discard');
});

test('waits for the saved chapter and applies progress after it becomes active', () => {
  const progress = createReadingProgress();
  const waitingReaderData = createReaderBookPayload({
    chapters: [
      {id: 'chapter-1', order: 0, title: 'Chapter One'},
      {id: 'chapter-2', order: 1, title: 'Chapter Two'},
    ],
    selectedChapterId: 'chapter-2',
  });

  assert.equal(getReadingProgressRestoreDecision(progress, waitingReaderData), 'wait');
  assert.equal(
    getReadingProgressRestoreDecision(progress, createReaderBookPayload()),
    'apply',
  );
});

test('prevents an older in-flight progress save from overwriting a newer position', async () => {
  const savedPositions: number[] = [];
  let activeSaveCount = 0;
  let maximumActiveSaveCount = 0;
  let releaseFirstSave = () => {};
  const firstSaveBlocker = new Promise<void>((resolve) => {
    releaseFirstSave = resolve;
  });
  const queue = createReadingProgressSaveQueue<number>(async (position) => {
    activeSaveCount += 1;
    maximumActiveSaveCount = Math.max(maximumActiveSaveCount, activeSaveCount);

    if (position === 1) {
      await firstSaveBlocker;
    }

    savedPositions.push(position);
    activeSaveCount -= 1;
  });

  void queue.enqueue(1);
  void queue.enqueue(2);
  const idle = queue.enqueue(3);

  assert.deepEqual(savedPositions, []);
  releaseFirstSave();
  await idle;

  assert.equal(maximumActiveSaveCount, 1);
  assert.deepEqual(savedPositions, [1, 3]);
});

test('continues with the latest queued progress after a save fails', async () => {
  const attemptedPositions: number[] = [];
  const queue = createReadingProgressSaveQueue<number>(async (position) => {
    attemptedPositions.push(position);

    if (position === 1) {
      throw new Error('Network unavailable');
    }
  });

  void queue.enqueue(1);
  await queue.enqueue(2);

  assert.deepEqual(attemptedPositions, [1, 2]);
});

function createReadingProgress(overrides: Partial<ReadingProgress> = {}): ReadingProgress {
  return {
    bookId: 'book-id',
    bookProgress: 0.25,
    chapterId: 'chapter-1',
    chapterProgress: 0.5,
    chapterTitle: 'Chapter One',
    contentRevision: 'current-revision',
    paragraphIndex: 4,
    paragraphOffsetPx: 12,
    updatedAt: '2026-07-15T00:00:00.000Z',
    ...overrides,
  };
}

function createReaderBookPayload(overrides: Partial<ReaderBookPayload> = {}): ReaderBookPayload {
  return {
    author: 'Author',
    bookId: 'book-id',
    bookStylesheet: '',
    chapterParagraphs: ['Paragraph'],
    chapters: [{id: 'chapter-1', order: 0, title: 'Chapter One'}],
    contentRevision: 'current-revision',
    selectedChapterId: 'chapter-1',
    selectedChapterTitle: 'Chapter One',
    title: 'Book',
    ...overrides,
  };
}
