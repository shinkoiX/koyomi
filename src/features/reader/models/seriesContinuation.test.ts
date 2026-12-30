import assert from 'node:assert/strict';
import test from 'node:test';
import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import {bookProgressPercent, prepareContinuation, resumeChapter, sameContinuation} from './seriesContinuation';
import {createReadingProgressSaveQueue} from './readingProgressSaveQueue';

const next: NextSeriesBook = {
  id: 'next', title: 'Story', volume: {number: 0.5}, isCompleted: false,
  contentRevision: 'next-1', sourceRevision: 'current-1',
  progress: {
    bookId: 'next', chapterId: 'ch2', chapterTitle: 'Scene', chapterProgress: 0.5,
    paragraphIndex: 4, paragraphOffsetPx: 0, bookProgress: 0.2, updatedAt: 'first',
    contentRevision: 'next-1',
  },
};

test('the prompt shows whole-book progress independently of the chapter percentage', () => {
  assert.equal(bookProgressPercent(next), 20);
  assert.equal(bookProgressPercent({...next, progress: null}), null);
  for (const [bookProgress, expected] of [[0, 0], [0.667, 67], [1, 100]]) {
    assert.equal(bookProgressPercent({...next, progress: {...next.progress!, bookProgress}}), expected);
  }
});

test('saved progress resumes even when completed and a changed candidate requires fresh confirmation', () => {
  assert.equal(resumeChapter(next), 'ch2');
  assert.equal(resumeChapter({...next, isCompleted: true}), 'ch2');
  assert.equal(resumeChapter({...next, progress: null}), null);
  assert(sameContinuation(next, structuredClone(next)));
  for (const change of [
    {id: 'other'}, {resumeChapterTitle: 'Revised'}, {sourceRevision: 'new'}, {contentRevision: 'new'}, {volume: {number: 0}},
    {progress: {...next.progress!, updatedAt: 'new'}}, {isCompleted: true},
  ]) assert(!sameContinuation(next, {...next, ...change}));
});

test('a speculative load and immediate confirmation share one request, with no eager load by default', async () => {
  let calls = 0;
  const job = prepareContinuation(async () => ++calls);
  assert.equal(calls, 0);
  job.warm();
  assert.equal(await job.acquire(), 1);
  assert.equal(await job.acquire(), 1);
  assert.equal(calls, 1);
});

test('cancellation aborts speculative work and a failed request may be retried', async () => {
  const cancelled = prepareContinuation((signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  cancelled.warm();
  const pending = cancelled.acquire();
  cancelled.cancel();
  await assert.rejects(pending, {name: 'AbortError'});

  let calls = 0;
  const attempt = prepareContinuation(async () => {
    if (++calls === 1) throw new Error('offline');
    return next;
  });
  await assert.rejects(attempt.acquire());
  assert.equal(await attempt.acquire(), next);
});

test('an in-flight save cannot lose the previous book end when another book starts', async () => {
  let release = () => {};
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const saved: string[] = [];
  const queue = createReadingProgressSaveQueue<string>(async (value) => {
    if (value === 'A9') await wait;
    saved.push(value);
  }, (value) => value[0]);
  void queue.enqueue('A9');
  const end = queue.enqueue('A10');
  const start = queue.enqueue('B0');
  release();
  assert.deepEqual(await Promise.all([end, start]), [true, true]);
  assert.deepEqual(saved.filter((v) => v.startsWith('A')), ['A9', 'A10']);
  assert(saved.includes('B0'));
});

test('a rejected terminal write is visible to the caller and does not poison retries', async () => {
  let calls = 0;
  const queue = createReadingProgressSaveQueue(async () => {
    if (++calls === 1) throw new Error('conflict');
  });
  assert.equal(await queue.enqueue('end'), false);
  assert.equal(await queue.enqueue('end'), true);
});
