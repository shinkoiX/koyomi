import type {UploadPreviewItem} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {ApiError} from '@/services/http/apiClient';
import {
  createUploadRequestLimiter,
  type UploadProgress,
  type UploadRequestLimiter,
} from '@/services/http/uploadRequest';
import {libraryGateway} from '@/services/library/libraryGateway';
import {defaultChunkUploadConcurrency} from '@/services/library/uploadConfig';

import {defaultShelfUploadMaxAttempts, type UploadCandidate} from './shelfUpload';

export interface UploadRunResult {
  failedCount: number;
  successCount: number;
}

export async function runPreviewedUploads({
  candidates,
  concurrency,
  isRunActive,
  onFailure,
  onProgress,
  onStart,
  onSuccess,
  shelfId,
}: {
  candidates: UploadCandidate[];
  concurrency: number;
  isRunActive: () => boolean;
  onFailure: (index: number, errorMessage: string) => void;
  onProgress: (index: number, progress: UploadProgress) => void;
  onStart: (index: number, attempt: number, maxAttempts: number) => void;
  onSuccess: (
    index: number,
    result: Awaited<ReturnType<typeof libraryGateway.uploadShelfFile>>,
  ) => void;
  shelfId: string;
}): Promise<UploadRunResult> {
  let hashedCandidates: Array<UploadCandidate & {contentHash: string}>;
  let previewByRelativePath: Map<string, UploadPreviewItem>;

  try {
    hashedCandidates = await mapWithConcurrency(candidates, concurrency, async (candidate) => ({
      ...candidate,
      contentHash: await hashFile(candidate.file),
    }));

    if (!isRunActive()) {
      return {failedCount: 0, successCount: 0};
    }

    const preview = await libraryGateway.previewShelfUploads(shelfId, toUploadPreviewCandidates(hashedCandidates));

    if (!isRunActive()) {
      return {failedCount: 0, successCount: 0};
    }

    previewByRelativePath = new Map(preview.items.map((item) => [item.relativePath, item]));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : messages.settings.shelfUpload.failed;
    let failedCount = 0;

    for (const [index, item] of candidates.entries()) {
      onFailure(index, item.file.size === 0 ? messages.settings.shelfUpload.failed : errorMessage);
      failedCount += 1;
    }

    return {failedCount, successCount: 0};
  }

  for (const [index, candidate] of candidates.entries()) {
    const previewItem = previewByRelativePath.get(candidate.sourcePath);

    if (previewItem?.status === 'skip') {
      onSuccess(index, toSkippedUploadResult(previewItem));
    }
  }

  const uploadCandidates = hashedCandidates
    .map((candidate, index) => ({candidate, index, previewItem: previewByRelativePath.get(candidate.sourcePath)}))
    .filter((item) => item.previewItem?.status !== 'skip');

  const uploadResult = await runConcurrentUploads({
    candidates: uploadCandidates,
    chunkLimiter: createUploadRequestLimiter(defaultChunkUploadConcurrency),
    concurrency,
    isRunActive,
    onFailure,
    onProgress,
    onStart,
    onSuccess,
    shelfId,
  });

  if (isRunActive() && uploadResult.successCount > 0) {
    try {
      await libraryGateway.scanShelf(shelfId, {notify: false});
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : messages.settings.shelfUpload.failed;

      for (const index of uploadResult.uploadedIndices) {
        onFailure(index, errorMessage);
      }

      return {
        failedCount: uploadResult.failedCount + uploadResult.uploadedIndices.length,
        successCount: 0,
      };
    }
  }

  return {
    failedCount: uploadResult.failedCount,
    successCount: uploadResult.successCount,
  };
}

async function runConcurrentUploads({
  candidates,
  chunkLimiter,
  concurrency,
  isRunActive,
  onFailure,
  onProgress,
  onStart,
  onSuccess,
  shelfId,
}: {
  candidates: Array<{candidate: UploadCandidate; index: number}>;
  chunkLimiter: UploadRequestLimiter;
  concurrency: number;
  isRunActive: () => boolean;
  onFailure: (index: number, errorMessage: string) => void;
  onProgress: (index: number, progress: UploadProgress) => void;
  onStart: (index: number, attempt: number, maxAttempts: number) => void;
  onSuccess: (
    index: number,
    result: Awaited<ReturnType<typeof libraryGateway.uploadShelfFile>>,
  ) => void;
  shelfId: string;
}) {
  let nextIndex = 0;
  let failedCount = 0;
  let successCount = 0;
  const uploadedIndices: number[] = [];

  async function worker() {
    while (true) {
      const candidateIndex = nextIndex;
      nextIndex += 1;

      if (candidateIndex >= candidates.length || !isRunActive()) {
        return;
      }

      const {candidate, index} = candidates[candidateIndex];

      try {
        const result = await uploadShelfFileWithRetries({
          candidate,
          chunkLimiter,
          index,
          isRunActive,
          onProgress,
          onStart,
          shelfId,
        });

        if (!isRunActive()) {
          return;
        }

        if (result.status === 'skipped') {
          onSuccess(index, result);
          continue;
        }

        successCount += 1;
        uploadedIndices.push(index);
        onSuccess(index, result);
      } catch (uploadError) {
        if (!isRunActive()) {
          return;
        }

        failedCount += 1;
        onFailure(
          index,
          uploadError instanceof Error ? uploadError.message : messages.settings.shelfUpload.failed,
        );
      }
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, candidates.length));

  await Promise.all(Array.from({length: workerCount}, () => worker()));

  return {failedCount, successCount, uploadedIndices};
}

async function uploadShelfFileWithRetries(input: {
  candidate: UploadCandidate;
  chunkLimiter: UploadRequestLimiter;
  index: number;
  isRunActive: () => boolean;
  onProgress: (index: number, progress: UploadProgress) => void;
  onStart: (index: number, attempt: number, maxAttempts: number) => void;
  shelfId: string;
}) {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= defaultShelfUploadMaxAttempts; attempt += 1) {
    if (!input.isRunActive()) {
      throw lastError ?? new Error(messages.settings.shelfUpload.failed);
    }

    input.onStart(input.index, attempt, defaultShelfUploadMaxAttempts);

    try {
      return await libraryGateway.uploadShelfFile(input.shelfId, input.candidate.file, {
        deferScan: true,
        chunkLimiter: input.chunkLimiter,
        isUploadActive: input.isRunActive,
        onProgress: (progress) => input.onProgress(input.index, progress),
        relativePath: input.candidate.sourcePath,
      });
    } catch (error) {
      lastError = error;

      if (attempt === defaultShelfUploadMaxAttempts || !isRetryableUploadError(error)) {
        throw error;
      }

      input.onStart(input.index, attempt + 1, defaultShelfUploadMaxAttempts);
      await waitForRetry(attempt);
    }
  }

  throw lastError ?? new Error(messages.settings.shelfUpload.failed);
}

function isRetryableUploadError(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500;
}

function waitForRetry(attempt: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, attempt * 750);
  });
}

function toSkippedUploadResult(previewItem: UploadPreviewItem) {
  return {
    fileName: previewItem.relativePath.split('/').at(-1) ?? previewItem.relativePath,
    size: previewItem.size,
    status: 'skipped' as const,
    storedPath: previewItem.storedPath,
  };
}

function toUploadPreviewCandidates(candidates: Array<UploadCandidate & {contentHash: string}>) {
  return candidates.map((candidate) => ({
    contentHash: candidate.contentHash,
    relativePath: candidate.sourcePath,
    size: candidate.file.size,
  }));
}

async function hashFile(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput, index: number) => Promise<TOutput>,
) {
  const results = new Array<TOutput>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));

  await Promise.all(
    Array.from({length: workerCount}, async () => {
      while (true) {
        const currentIndex = nextIndex;
        nextIndex += 1;

        if (currentIndex >= items.length) {
          return;
        }

        results[currentIndex] = await worker(items[currentIndex], currentIndex);
      }
    }),
  );

  return results;
}
