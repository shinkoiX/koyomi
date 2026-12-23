import {useEffect, useRef, useState} from 'react';

import type {ShelfBookType} from '@/features/library/models/types';
import {getAllowedShelfFileExtensions} from '@/features/library/models/shelfFileCompatibility';
import {isShelfUploadCompatible} from '@shared/library/companionUpload.js';
import {messages} from '@/i18n';
import {joinUploadTargetPath} from '../models/shelfUploadPath';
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
import {
  clearUploadDismissTimer,
  resetUploadInputValues,
  updateUploadBatchItem,
} from '../models/shelfUploadBatchState';
import {createUploadBatchNotification} from '../models/shelfUploadNotification';
import {useShelfUploadInputHandlers} from './useShelfUploadInputHandlers';
import {useShelfUploadPaths} from './useShelfUploadPaths';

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
  const successDismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uploadRunIdRef = useRef(0);
  const [dragTarget, setDragTarget] = useState<'files' | 'collection' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadTarget, setUploadTarget] = useState<ShelfUploadTarget | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadBatch, setUploadBatch] = useState<UploadBatchItem[]>([]);
  const {
    isLoadingUploadCollections,
    selectedUploadPath,
    setSelectedUploadPath,
    uploadPathOptions,
  } = useShelfUploadPaths({isOpen, shelfId, shelfUploadsPath});
  const inputHandlers = useShelfUploadInputHandlers({
    setDragTarget,
    setError,
    startUpload,
  });
  const {collectionInputRef, fileInputRef} = inputHandlers;

  useEffect(() => {
    if (isOpen) {
      return;
    }

    uploadRunIdRef.current += 1;
    clearUploadDismissTimer(successDismissTimeoutRef);
    setDragTarget(null);
    setError(null);
    setIsUploading(false);
    setSelectedUploadPath('');
    setUploadTarget(null);
    setUploadBatch([]);
    resetUploadInputValues(fileInputRef, collectionInputRef);
  }, [collectionInputRef, fileInputRef, isOpen, setSelectedUploadPath]);

  useEffect(() => () => clearUploadDismissTimer(successDismissTimeoutRef), []);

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

    clearUploadDismissTimer(successDismissTimeoutRef);
    setError(null);
    setIsUploading(true);
    setUploadTarget(target);
    setUploadBatch(createUploadBatch(uploadCandidates));

    let uploadResult: UploadRunResult | null = null;
    const compatibleUploadItems = uploadCandidates
      .map((candidate, index) => ({candidate, index}))
      .filter((item) => isShelfUploadCompatible(shelfBookType, item.candidate.sourcePath));
    const incompatibleUploadItems = uploadCandidates
      .map((candidate, index) => ({candidate, index}))
      .filter((item) => !isShelfUploadCompatible(shelfBookType, item.candidate.sourcePath));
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
        resetUploadInputValues(fileInputRef, collectionInputRef);
      }
    }
  }

  function dismissUploadResult() {
    if (isUploading) {
      return;
    }

    clearUploadDismissTimer(successDismissTimeoutRef);
    setUploadBatch([]);
    setUploadTarget(null);
    setError(null);
  }

  return {
    ...inputHandlers,
    dragTarget,
    dismissUploadResult,
    error,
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
