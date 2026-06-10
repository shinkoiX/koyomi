import {useEffect, useRef, useState, type ChangeEvent, type DragEvent, type RefObject} from 'react';

import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {UploadPreviewItem} from '@/features/library/models/types';

import {
  createUploadBatch,
  defaultShelfUploadConcurrency,
  getUploadBatchSummary,
  getUploadSourcePath,
  type ShelfUploadTarget,
  type UploadBatchItem,
  type UploadCandidate,
} from '../models/shelfUpload';

const uploadSuccessDismissDelayMs = 1600;

interface UseShelfUploadViewModelOptions {
  isOpen: boolean;
  onCatalogRefresh: () => Promise<void>;
  onNotificationCreated?: () => void;
  shelfId: string | null;
  shelfName: string | null;
}

export function useShelfUploadViewModel({
  isOpen,
  onCatalogRefresh,
  onNotificationCreated,
  shelfId,
  shelfName,
}: UseShelfUploadViewModelOptions) {
  const collectionInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const successDismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uploadRunIdRef = useRef(0);
  const [dragTarget, setDragTarget] = useState<'files' | 'collection' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadTarget, setUploadTarget] = useState<ShelfUploadTarget | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadBatch, setUploadBatch] = useState<UploadBatchItem[]>([]);

  useEffect(() => {
    if (isOpen) {
      return;
    }

    uploadRunIdRef.current += 1;
    clearSuccessDismissTimer(successDismissTimeoutRef);
    setDragTarget(null);
    setError(null);
    setIsUploading(false);
    setUploadTarget(null);
    setUploadBatch([]);
    resetInputValues(fileInputRef, collectionInputRef);
  }, [isOpen]);

  useEffect(() => () => clearSuccessDismissTimer(successDismissTimeoutRef), []);

  const summary = getUploadBatchSummary(uploadBatch, isUploading);

  async function startUpload(target: ShelfUploadTarget, candidates: UploadCandidate[]) {
    if (!shelfId || candidates.length === 0 || isUploading) {
      return;
    }

    const runId = uploadRunIdRef.current + 1;
    uploadRunIdRef.current = runId;

    clearSuccessDismissTimer(successDismissTimeoutRef);
    setError(null);
    setIsUploading(true);
    setUploadTarget(target);
    setUploadBatch(createUploadBatch(candidates));

    let uploadResult: UploadRunResult | null = null;

    try {
      uploadResult = await runPreviewedUploads({
        candidates,
        concurrency: defaultShelfUploadConcurrency,
        isRunActive: () => uploadRunIdRef.current === runId,
        onFailure: (index, uploadErrorMessage) => {
          setUploadBatch((current) => updateUploadBatchItem(current, index, {
            error: uploadErrorMessage,
            status: 'failed',
          }));
        },
        onStart: (index) => {
          setUploadBatch((current) => updateUploadBatchItem(current, index, {status: 'uploading'}));
        },
        onSuccess: (index, result) => {
          setUploadBatch((current) => updateUploadBatchItem(current, index, {
            size: result.size,
            status: result.status === 'skipped' ? 'skipped' : 'success',
            storedPath: result.storedPath,
          }));
        },
        shelfId,
      });
    } finally {
      if (uploadRunIdRef.current !== runId) {
        return;
      }

      setIsUploading(false);
      if (uploadResult && shelfName && (uploadResult.successCount > 0 || uploadResult.failedCount > 0)) {
        void createUploadBatchNotification({
          failedCount: uploadResult.failedCount,
          onNotificationCreated,
          shelfId,
          shelfName,
          successCount: uploadResult.successCount,
          target,
          totalCount: candidates.length,
        });
      }

      if (uploadResult?.failedCount === 0) {
        await onCatalogRefresh();
        successDismissTimeoutRef.current = setTimeout(() => {
          if (uploadRunIdRef.current !== runId) {
            return;
          }

          setUploadBatch([]);
          setUploadTarget(null);
          successDismissTimeoutRef.current = null;
        }, uploadSuccessDismissDelayMs);
      }
      resetInputValues(fileInputRef, collectionInputRef);
    }
  }

  function dismissUploadResult() {
    if (isUploading) {
      return;
    }

    clearSuccessDismissTimer(successDismissTimeoutRef);
    setUploadBatch([]);
    setUploadTarget(null);
    setError(null);
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const files = toFiles(event.target.files);

    if (files.length === 0) {
      return;
    }

    void startUpload('files', files.map((file) => ({file, sourcePath: file.name})));
  }

  function handleCollectionInputChange(event: ChangeEvent<HTMLInputElement>) {
    const candidates = toFiles(event.target.files).map((file) => ({
      file,
      sourcePath: getUploadSourcePath(file),
    }));

    if (candidates.length === 0) {
      setError(messages.settings.shelfUpload.emptyCollection);
      return;
    }

    void startUpload('collection', candidates);
  }

  function handleFileDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragTarget(null);

    const files = toFiles(event.dataTransfer.files);

    if (files.length === 0) {
      return;
    }

    void startUpload('files', files.map((file) => ({file, sourcePath: file.name})));
  }

  async function handleCollectionDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragTarget(null);

    const candidates = await collectCollectionCandidates(
      Array.from(event.dataTransfer.items ?? []),
      event.dataTransfer.files,
    );

    if (candidates.success === false) {
      setError(candidates.error);
      return;
    }

    if (candidates.items.length === 0) {
      setError(messages.settings.shelfUpload.emptyCollection);
      return;
    }

    void startUpload('collection', candidates.items);
  }

  return {
    collectionInputRef,
    dragTarget,
    dismissUploadResult,
    error,
    fileInputRef,
    handleCollectionDrop,
    handleCollectionInputChange,
    handleFileDrop,
    handleFileInputChange,
    isUploading,
    setDragTarget,
    summary,
    uploadTarget,
    uploadBatch,
  };
}

interface UploadRunResult {
  failedCount: number;
  successCount: number;
}

async function runPreviewedUploads({
  candidates,
  concurrency,
  isRunActive,
  onFailure,
  onStart,
  onSuccess,
  shelfId,
}: {
  candidates: UploadCandidate[];
  concurrency: number;
  isRunActive: () => boolean;
  onFailure: (index: number, errorMessage: string) => void;
  onStart: (index: number) => void;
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

    const preview = await libraryGateway.previewShelfUploads(
      shelfId,
      hashedCandidates.map((candidate) => ({
        contentHash: candidate.contentHash,
        relativePath: candidate.sourcePath,
        size: candidate.file.size,
      })),
    );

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
    concurrency,
    isRunActive,
    onFailure,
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
  concurrency,
  isRunActive,
  onFailure,
  onStart,
  onSuccess,
  shelfId,
}: {
  candidates: Array<{candidate: UploadCandidate; index: number}>;
  concurrency: number;
  isRunActive: () => boolean;
  onFailure: (index: number, errorMessage: string) => void;
  onStart: (index: number) => void;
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
      onStart(index);

      try {
        const result = await libraryGateway.uploadShelfFile(shelfId, candidate.file, {
          deferScan: true,
          relativePath: candidate.sourcePath,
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

function toSkippedUploadResult(previewItem: UploadPreviewItem) {
  return {
    fileName: previewItem.relativePath.split('/').at(-1) ?? previewItem.relativePath,
    size: previewItem.size,
    status: 'skipped' as const,
    storedPath: previewItem.storedPath,
  };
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

async function createUploadBatchNotification(input: {
  failedCount: number;
  onNotificationCreated?: () => void;
  shelfId: string;
  shelfName: string;
  successCount: number;
  target: ShelfUploadTarget;
  totalCount: number;
}) {
  try {
    await libraryGateway.createUploadNotification({
      ...input,
      kind: 'shelf-upload',
    });
    input.onNotificationCreated?.();
  } catch {
    // Upload completion remains authoritative even if the notification inbox update fails.
  }
}

function updateUploadBatchItem(
  uploadBatch: UploadBatchItem[],
  itemIndex: number,
  nextValues: Partial<UploadBatchItem>,
) {
  return uploadBatch.map((item, index) =>
    index === itemIndex
      ? {
          ...item,
          ...nextValues,
        }
      : item,
  );
}

function resetInputValues(
  fileInputRef: RefObject<HTMLInputElement | null>,
  collectionInputRef: RefObject<HTMLInputElement | null>,
) {
  if (fileInputRef.current) {
    fileInputRef.current.value = '';
  }

  if (collectionInputRef.current) {
    collectionInputRef.current.value = '';
  }
}

function clearSuccessDismissTimer(timeoutRef: RefObject<ReturnType<typeof setTimeout> | null>) {
  if (!timeoutRef.current) {
    return;
  }

  clearTimeout(timeoutRef.current);
  timeoutRef.current = null;
}

function toFiles(fileList: FileList | null) {
  return fileList ? (Array.from(fileList) as File[]) : [];
}

async function collectCollectionCandidates(
  items: DataTransferItem[],
  fileList: FileList,
): Promise<{success: true; items: UploadCandidate[]} | {success: false; error: string}> {
  const entries = items
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    const nestedFiles = await Promise.all(entries.map((entry) => readDroppedEntry(entry, '')));

    return {
      success: true,
      items: nestedFiles.flat().sort((left, right) => left.sourcePath.localeCompare(right.sourcePath)),
    };
  }

  const fallbackFiles = toFiles(fileList).map((file) => ({
    file,
    sourcePath: getUploadSourcePath(file),
  }));

  if (fallbackFiles.some((item) => item.file.webkitRelativePath)) {
    return {success: true, items: fallbackFiles};
  }

  return {success: false, error: messages.settings.shelfUpload.unsupportedCollectionDrop};
}

async function readDroppedEntry(
  entry: FileSystemEntry,
  parentPath: string,
): Promise<UploadCandidate[]> {
  if (entry.isFile) {
    const file = await readDroppedFile(entry as FileSystemFileEntry);

    return [{file, sourcePath: joinUploadPath(parentPath, file.name)}];
  }

  if (entry.isDirectory) {
    const nextParentPath = joinUploadPath(parentPath, entry.name);
    const childEntries = await readDroppedDirectoryEntries(entry as FileSystemDirectoryEntry);
    const nestedFiles = await Promise.all(
      childEntries.map((childEntry) => readDroppedEntry(childEntry, nextParentPath)),
    );

    return nestedFiles.flat();
  }

  return [];
}

function readDroppedFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

async function readDroppedDirectoryEntries(entry: FileSystemDirectoryEntry) {
  const reader = entry.createReader();
  const entries: FileSystemEntry[] = [];

  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });

    if (batch.length === 0) {
      return entries;
    }

    entries.push(...batch);
  }
}

function joinUploadPath(parentPath: string, entryName: string) {
  return parentPath ? `${parentPath}/${entryName}` : entryName;
}
