import {useEffect, useRef, useState, type ChangeEvent, type DragEvent, type RefObject} from 'react';

import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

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

    let uploadResult: Awaited<ReturnType<typeof runConcurrentUploads>> | null = null;

    try {
      uploadResult = await runConcurrentUploads({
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
            status: 'success',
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
      if (uploadResult && shelfName) {
        void createUploadBatchNotification({
          failedCount: uploadResult.failedCount,
          onNotificationCreated,
          shelfId,
          shelfName,
          successCount: candidates.length - uploadResult.failedCount,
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

async function runConcurrentUploads({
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
}) {
  let nextIndex = 0;
  let failedCount = 0;

  async function worker() {
    while (true) {
      const candidateIndex = nextIndex;
      nextIndex += 1;

      if (candidateIndex >= candidates.length || !isRunActive()) {
        return;
      }

      const candidate = candidates[candidateIndex];
      onStart(candidateIndex);

      try {
        const result = await libraryGateway.uploadShelfFile(shelfId, candidate.file, {
          relativePath: candidate.sourcePath,
        });

        if (!isRunActive()) {
          return;
        }

        onSuccess(candidateIndex, result);
      } catch (uploadError) {
        if (!isRunActive()) {
          return;
        }

        failedCount += 1;
        onFailure(
          candidateIndex,
          uploadError instanceof Error ? uploadError.message : messages.settings.shelfUpload.failed,
        );
      }
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, candidates.length));

  await Promise.all(Array.from({length: workerCount}, () => worker()));

  return {failedCount};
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
