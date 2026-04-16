export const defaultShelfUploadConcurrency = 5;

export type ShelfUploadTarget = 'files' | 'collection';
export type UploadBatchStatus = 'pending' | 'uploading' | 'success' | 'failed';

export interface UploadCandidate {
  file: File;
  sourcePath: string;
}

export interface UploadBatchItem {
  error: string | null;
  size: number;
  sourcePath: string;
  status: UploadBatchStatus;
  storedPath: string | null;
}

export interface UploadBatchSummary {
  completedCount: number;
  failedCount: number;
  remainingCount: number;
  successCount: number;
  tone: 'muted' | 'success';
}

export function createUploadBatch(candidates: UploadCandidate[]): UploadBatchItem[] {
  return candidates.map((candidate) => ({
    error: null,
    size: candidate.file.size,
    sourcePath: candidate.sourcePath,
    status: 'pending',
    storedPath: null,
  }));
}

export function getUploadBatchSummary(
  uploadBatch: UploadBatchItem[],
  isUploading: boolean,
): UploadBatchSummary {
  const completedCount = uploadBatch.filter(
    (item) => item.status === 'success' || item.status === 'failed',
  ).length;
  const failedCount = uploadBatch.filter((item) => item.status === 'failed').length;
  const remainingCount = uploadBatch.length - completedCount;
  const successCount = uploadBatch.filter((item) => item.status === 'success').length;

  return {
    completedCount,
    failedCount,
    remainingCount,
    successCount,
    tone: isUploading || failedCount > 0 ? 'muted' : 'success',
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

export function getUploadSourcePath(file: File) {
  const relativePath = file.webkitRelativePath?.trim();

  return relativePath ? relativePath.replace(/\\/g, '/').replace(/\/+/g, '/') : file.name;
}
