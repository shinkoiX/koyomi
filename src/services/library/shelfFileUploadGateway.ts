import type {
  ChunkedUploadSessionPayload,
  UploadedShelfFile,
} from '@/features/library/models/types';
import {apiRequest} from '@/services/http/apiClient';
import {
  createUploadRequestLimiter,
  uploadBinaryRequest,
  type UploadProgress,
  type UploadRequestLimiter,
} from '@/services/http/uploadRequest';
import {chunkedShelfUploadThresholdBytes, defaultChunkUploadConcurrency} from '@/services/library/uploadConfig';

export interface UploadShelfFileOptions {
  chunkLimiter?: UploadRequestLimiter;
  deferScan?: boolean;
  isUploadActive?: () => boolean;
  onProgress?: (progress: UploadProgress) => void;
  relativePath?: string;
}

export async function uploadShelfFileRequest(
  shelfId: string,
  file: File,
  options?: UploadShelfFileOptions,
) {
  return file.size > chunkedShelfUploadThresholdBytes
    ? uploadChunkedShelfFile(shelfId, file, options)
    : uploadDirectShelfFile(shelfId, file, options);
}

async function uploadDirectShelfFile(
  shelfId: string,
  file: File,
  options?: UploadShelfFileOptions,
) {
  return uploadBinaryRequest<UploadedShelfFile>(`/api/shelves/${shelfId}/upload`, {
    body: file,
    headers: {
      'Content-Type': 'application/octet-stream',
      ...(options?.deferScan ? {'X-Defer-Scan': 'true'} : {}),
      'X-Upload-Filename': encodeURIComponent(file.name),
      ...(options?.relativePath
        ? {'X-Upload-Path': encodeURIComponent(options.relativePath)}
        : {}),
    },
    method: 'POST',
    onProgress: options?.onProgress,
  });
}

async function uploadChunkedShelfFile(
  shelfId: string,
  file: File,
  options?: UploadShelfFileOptions,
) {
  const relativePath = options?.relativePath ?? file.name;
  const limiter = options?.chunkLimiter ?? createUploadRequestLimiter(defaultChunkUploadConcurrency);
  let session: ChunkedUploadSessionPayload | null = null;

  try {
    assertUploadActive(options ?? {});
    session = await apiRequest<ChunkedUploadSessionPayload>(`/api/shelves/${shelfId}/upload/chunked`, {
      body: JSON.stringify({
        relativePath,
        size: file.size,
      }),
      method: 'POST',
    });

    await uploadShelfFileChunks({
      file,
      isUploadActive: options?.isUploadActive,
      limiter,
      onProgress: options?.onProgress,
      session,
      shelfId,
    });

    assertUploadActive(options ?? {});
    const uploadedFile = await apiRequest<UploadedShelfFile>(
      `/api/shelves/${shelfId}/upload/chunked/${session.uploadId}/complete`,
      {
        headers: options?.deferScan ? {'X-Defer-Scan': 'true'} : undefined,
        method: 'POST',
      },
    );

    options?.onProgress?.({
      loadedBytes: file.size,
      totalBytes: file.size,
    });

    return uploadedFile;
  } catch (error) {
    if (session) {
      await abortChunkedShelfUpload(shelfId, session.uploadId);
    }

    throw error;
  }
}

async function uploadShelfFileChunks(input: {
  file: File;
  isUploadActive?: () => boolean;
  limiter: UploadRequestLimiter;
  onProgress?: (progress: UploadProgress) => void;
  session: ChunkedUploadSessionPayload;
  shelfId: string;
}) {
  const chunkLoadedBytes = Array.from({length: input.session.chunkCount}, () => 0);
  let nextChunkIndex = 0;
  let hasFailed = false;

  async function worker() {
    while (!hasFailed) {
      const chunkIndex = nextChunkIndex;
      nextChunkIndex += 1;

      if (chunkIndex >= input.session.chunkCount) {
        return;
      }

      try {
        await uploadShelfFileChunk({
          ...input,
          chunkIndex,
          chunkLoadedBytes,
          shouldSkip: () => hasFailed,
        });
      } catch (error) {
        hasFailed = true;
        throw error;
      }
    }
  }

  const workerCount = Math.min(defaultChunkUploadConcurrency, input.session.chunkCount);
  const results = await Promise.allSettled(Array.from({length: workerCount}, () => worker()));
  const failedResult = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');

  if (failedResult) {
    throw failedResult.reason;
  }
}

async function uploadShelfFileChunk(input: {
  chunkIndex: number;
  chunkLoadedBytes: number[];
  file: File;
  isUploadActive?: () => boolean;
  limiter: UploadRequestLimiter;
  onProgress?: (progress: UploadProgress) => void;
  session: ChunkedUploadSessionPayload;
  shelfId: string;
  shouldSkip: () => boolean;
}) {
  const startByte = input.chunkIndex * input.session.chunkSizeBytes;
  const endByte = Math.min(startByte + input.session.chunkSizeBytes, input.file.size);
  const chunk = input.file.slice(startByte, endByte);

  await input.limiter.run(async () => {
    if (input.shouldSkip()) {
      return;
    }

    assertUploadActive(input);
    await uploadBinaryRequest<void>(
      `/api/shelves/${input.shelfId}/upload/chunked/${input.session.uploadId}/chunks/${input.chunkIndex}`,
      {
        body: chunk,
        headers: {'Content-Type': 'application/octet-stream'},
        method: 'PUT',
        onProgress: (progress) => {
          input.chunkLoadedBytes[input.chunkIndex] = progress.loadedBytes;
          emitChunkedUploadProgress({
            chunkLoadedBytes: input.chunkLoadedBytes,
            fileSize: input.file.size,
            onProgress: input.onProgress,
          });
        },
      },
    );

    input.chunkLoadedBytes[input.chunkIndex] = chunk.size;
    emitChunkedUploadProgress({
      chunkLoadedBytes: input.chunkLoadedBytes,
      fileSize: input.file.size,
      onProgress: input.onProgress,
    });
  });
}

async function abortChunkedShelfUpload(shelfId: string, uploadId: string) {
  try {
    await apiRequest(`/api/shelves/${shelfId}/upload/chunked/${uploadId}`, {
      method: 'DELETE',
    });
  } catch {
    // The original upload error remains the actionable failure for the queue.
  }
}

function emitChunkedUploadProgress(input: {
  chunkLoadedBytes: number[];
  fileSize: number;
  onProgress?: (progress: UploadProgress) => void;
}) {
  input.onProgress?.({
    loadedBytes: Math.min(
      input.fileSize,
      input.chunkLoadedBytes.reduce((sum, loadedBytes) => sum + loadedBytes, 0),
    ),
    totalBytes: input.fileSize,
  });
}

function assertUploadActive(options: {isUploadActive?: () => boolean}) {
  if (options.isUploadActive && !options.isUploadActive()) {
    throw new Error('Upload was cancelled.');
  }
}
