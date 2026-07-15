import {useEffect, useRef, useState, type ChangeEvent, type DragEvent, type RefObject} from 'react';

import type {ShelfBookType} from '@/features/library/models/types';
import {
  getAllowedShelfFileExtensions,
  isShelfFileCompatible,
} from '@/features/library/models/shelfFileCompatibility';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

import {collectCollectionCandidates, toFiles} from '../models/shelfUploadDrop';
import {
  buildShelfUploadPathOptions,
  joinUploadTargetPath,
  type ShelfUploadPathOption,
} from '../models/shelfUploadPath';
import {runPreviewedUploads, type UploadRunResult} from '../models/shelfUploadRunner';
import {
  createUploadBatch,
  defaultShelfUploadConcurrency,
  defaultShelfUploadMaxAttempts,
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
  shelfBookType: ShelfBookType | null;
  shelfId: string | null;
  shelfName: string | null;
  shelfUploadsPath: string | null;
}

export function useShelfUploadViewModel({
  isOpen,
  onCatalogRefresh,
  onNotificationCreated,
  shelfBookType,
  shelfId,
  shelfName,
  shelfUploadsPath,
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
  const [selectedUploadPath, setSelectedUploadPath] = useState('');
  const [uploadPathOptions, setUploadPathOptions] = useState<ShelfUploadPathOption[]>([]);
  const [isLoadingUploadCollections, setIsLoadingUploadCollections] = useState(false);

  useEffect(() => {
    if (!isOpen || !shelfId || !shelfUploadsPath) {
      setSelectedUploadPath('');
      setUploadPathOptions([]);
      setIsLoadingUploadCollections(false);
      return;
    }

    let isCurrentRequest = true;

    setSelectedUploadPath('');
    setIsLoadingUploadCollections(true);
    void Promise.allSettled([
      libraryGateway.getShelfCatalogPage(shelfId, {limit: 1, offset: 0}),
      libraryGateway.browseDirectories(shelfUploadsPath),
    ])
      .then(([catalogResult, directoryResult]) => {
        if (!isCurrentRequest) {
          return;
        }

        const collections = catalogResult.status === 'fulfilled'
          ? catalogResult.value.collections.filter((collection) => collection.sourceType === 'upload')
          : [];
        const directories = directoryResult.status === 'fulfilled'
          ? directoryResult.value.directories
          : [];

        setUploadPathOptions(buildShelfUploadPathOptions(collections, directories));
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsLoadingUploadCollections(false);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [isOpen, shelfId, shelfUploadsPath]);

  useEffect(() => {
    if (isOpen) {
      return;
    }

    uploadRunIdRef.current += 1;
    clearSuccessDismissTimer(successDismissTimeoutRef);
    setDragTarget(null);
    setError(null);
    setIsUploading(false);
    setSelectedUploadPath('');
    setUploadTarget(null);
    setUploadBatch([]);
    resetInputValues(fileInputRef, collectionInputRef);
  }, [isOpen]);

  useEffect(() => () => clearSuccessDismissTimer(successDismissTimeoutRef), []);

  const summary = getUploadBatchSummary(uploadBatch, isUploading);

  async function startUpload(target: ShelfUploadTarget, candidates: UploadCandidate[]) {
    if (!shelfId || !shelfBookType || candidates.length === 0 || isUploading) {
      return;
    }

    const runId = uploadRunIdRef.current + 1;
    uploadRunIdRef.current = runId;
    const uploadCandidates = candidates.map((candidate) => ({
      ...candidate,
      sourcePath: joinUploadTargetPath(selectedUploadPath, candidate.sourcePath),
    }));

    clearSuccessDismissTimer(successDismissTimeoutRef);
    setError(null);
    setIsUploading(true);
    setUploadTarget(target);
    setUploadBatch(createUploadBatch(uploadCandidates));

    let uploadResult: UploadRunResult | null = null;
    const compatibleUploadItems = uploadCandidates
      .map((candidate, index) => ({candidate, index}))
      .filter((item) => isShelfFileCompatible(shelfBookType, item.candidate.sourcePath));
    const incompatibleUploadItems = uploadCandidates
      .map((candidate, index) => ({candidate, index}))
      .filter((item) => !isShelfFileCompatible(shelfBookType, item.candidate.sourcePath));
    const incompatibleError = messages.settings.shelfUpload.unsupportedFileType(
      getAllowedShelfFileExtensions(shelfBookType).map((extension) => extension.toUpperCase()).join(', '),
    );

    try {
      for (const item of incompatibleUploadItems) {
        setUploadBatch((current) => updateUploadBatchItem(current, item.index, {
          error: incompatibleError,
          status: 'failed',
        }));
      }

      if (compatibleUploadItems.length === 0) {
        uploadResult = {
          failedCount: incompatibleUploadItems.length,
          successCount: 0,
        };
      } else {
        const compatibleUploadResult = await runPreviewedUploads({
          candidates: compatibleUploadItems.map((item) => item.candidate),
          concurrency: defaultShelfUploadConcurrency,
          isRunActive: () => uploadRunIdRef.current === runId,
          onFailure: (index, uploadErrorMessage) => {
            setUploadBatch((current) => updateUploadBatchItem(current, compatibleUploadItems[index].index, {
              error: uploadErrorMessage,
              status: 'failed',
            }));
          },
          onProgress: (index, progress) => {
            const sourceIndex = compatibleUploadItems[index].index;
            const uploadProgress = progress.totalBytes > 0
              ? progress.loadedBytes / progress.totalBytes
              : 0;

            setUploadBatch((current) => updateUploadBatchItem(current, sourceIndex, {
              uploadedBytes: progress.loadedBytes,
              uploadProgress,
            }));
          },
          onStart: (index, attempt, maxAttempts) => {
            setUploadBatch((current) => updateUploadBatchItem(
              current,
              compatibleUploadItems[index].index,
              {
                error: null,
                maxUploadAttempts: maxAttempts,
                status: 'uploading',
                uploadedBytes: 0,
                uploadAttempt: attempt,
                uploadProgress: 0,
              },
            ));
          },
          onSuccess: (index, result) => {
            setUploadBatch((current) => updateUploadBatchItem(current, compatibleUploadItems[index].index, {
              maxUploadAttempts: defaultShelfUploadMaxAttempts,
              size: result.size,
              status: result.status === 'skipped' ? 'skipped' : 'success',
              storedPath: result.storedPath,
              uploadedBytes: result.size,
              uploadProgress: 1,
            }));
          },
          shelfId,
        });

        uploadResult = {
          failedCount: compatibleUploadResult.failedCount + incompatibleUploadItems.length,
          successCount: compatibleUploadResult.successCount,
        };
      }
    } finally {
      if (uploadRunIdRef.current === runId) {
        setIsUploading(false);
        if (uploadResult && shelfName && (uploadResult.successCount > 0 || uploadResult.failedCount > 0)) {
          void createUploadBatchNotification({
            failedCount: uploadResult.failedCount,
            onNotificationCreated,
            shelfId,
            shelfName,
            successCount: uploadResult.successCount,
            target,
            totalCount: uploadCandidates.length,
          });
        }

        if (uploadResult && uploadResult.successCount > 0) {
          await onCatalogRefresh();
        }

        if (uploadResult?.failedCount === 0) {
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
    isLoadingUploadCollections,
    selectedUploadPath,
    setDragTarget,
    setSelectedUploadPath,
    summary,
    uploadPathOptions,
    uploadTarget,
    uploadBatch,
  };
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
