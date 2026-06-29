export const defaultShelfUploadConcurrency = 5;
export const defaultShelfUploadMaxAttempts = 3;

export type ShelfUploadTarget = 'files' | 'collection';
export type UploadBatchStatus = 'pending' | 'uploading' | 'success' | 'skipped' | 'failed';

export interface UploadCandidate {
  file: File;
  sourcePath: string;
}

export interface UploadBatchItem {
  error: string | null;
  maxUploadAttempts: number;
  size: number;
  sourcePath: string;
  status: UploadBatchStatus;
  storedPath: string | null;
  uploadedBytes: number;
  uploadAttempt: number;
  uploadProgress: number;
}

export interface UploadBatchSummary {
  completedCount: number;
  failedCount: number;
  remainingCount: number;
  skippedCount: number;
  successCount: number;
  tone: 'muted' | 'success';
  totalBytes: number;
  transferredBytes: number;
  uploadProgress: number;
}

export function createUploadBatch(candidates: UploadCandidate[]): UploadBatchItem[] {
  return candidates.map((candidate) => ({
    error: null,
    maxUploadAttempts: defaultShelfUploadMaxAttempts,
    size: candidate.file.size,
    sourcePath: candidate.sourcePath,
    status: 'pending',
    storedPath: null,
    uploadedBytes: 0,
    uploadAttempt: 0,
    uploadProgress: 0,
  }));
}

export function getUploadBatchSummary(
  uploadBatch: UploadBatchItem[],
  isUploading: boolean,
): UploadBatchSummary {
  const completedCount = uploadBatch.filter(
    (item) => item.status === 'success' || item.status === 'skipped' || item.status === 'failed',
  ).length;
  const failedCount = uploadBatch.filter((item) => item.status === 'failed').length;
  const remainingCount = uploadBatch.length - completedCount;
  const skippedCount = uploadBatch.filter((item) => item.status === 'skipped').length;
  const successCount = uploadBatch.filter((item) => item.status === 'success').length;
  const totalBytes = uploadBatch.reduce((sum, item) => sum + item.size, 0);
  const transferredBytes = uploadBatch.reduce((sum, item) => {
    if (item.status === 'success' || item.status === 'skipped') {
      return sum + item.size;
    }

    return sum + Math.min(item.uploadedBytes, item.size);
  }, 0);
  const uploadProgress = totalBytes > 0 ? transferredBytes / totalBytes : 0;

  return {
    completedCount,
    failedCount,
    remainingCount,
    skippedCount,
    successCount,
    tone: isUploading || failedCount > 0 ? 'muted' : 'success',
    totalBytes,
    transferredBytes,
    uploadProgress,
  };
}

export function formatUploadFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function formatUploadPercent(progress: number) {
  return `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
}

export function getUploadSourcePath(file: File) {
  const relativePath = file.webkitRelativePath?.trim();

  return relativePath ? relativePath.replace(/\\/g, '/').replace(/\/+/g, '/') : file.name;
}
