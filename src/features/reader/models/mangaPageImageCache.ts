import type {MangaReaderPage, MangaReaderPagePart} from '@/features/library/models/types';
import {estimateDecodedImageBytes} from '@/features/reader/models/cacheMetrics';
import {
  buildPreloadIndexSequence,
  buildRetainedIndexSet,
  sortIndexesForEviction,
} from '@/features/reader/models/preloadScheduler';

export type MangaReaderPageImageLoadState =
  | {
    loadedBytes: number;
    objectUrl: null;
    speedBytesPerSecond: number | null;
    status: 'error' | 'idle' | 'loading';
    totalBytes: number | null;
  }
  | {
    loadedBytes: number;
    objectUrl: string;
    speedBytesPerSecond: number | null;
    status: 'loaded';
    totalBytes: number | null;
  };

export interface MangaPageImageCacheEntry {
  abortController: AbortController | null;
  estimatedBytes: number;
  imageUrl: string;
  loadedBytes: number;
  objectUrl: string | null;
  pageIndex: number;
  speedBytesPerSecond: number | null;
  status: MangaReaderPageImageLoadState['status'];
  totalBytes: number | null;
}

export interface MangaReaderPageImageProgress {
  loadedBytes: number;
  speedBytesPerSecond: number | null;
  totalBytes: number | null;
}

export interface LoadedMangaReaderPageImage extends MangaReaderPageImageProgress {
  estimatedBytes: number;
  objectUrl: string;
}

export const idleMangaReaderPageImageLoadState: MangaReaderPageImageLoadState = {
  loadedBytes: 0,
  objectUrl: null,
  speedBytesPerSecond: null,
  status: 'idle',
  totalBytes: null,
};

interface MangaPageImageWindowInput {
  activePageIndexes: number[];
  aheadLimit: number;
  behindLimit: number;
  currentPageIndex: number;
  pageCount: number;
}

interface MangaAdjacentPageImageWindowInput {
  aheadLimit: number;
  behindLimit: number;
  currentPageCount: number;
  currentPageIndex: number;
  maxAheadCount: number;
  maxBehindCount: number;
  nextPageCount: number;
  previousPageCount: number;
}

export interface MangaAdjacentPageImageLoadIndexes {
  nextPageIndexes: number[];
  previousPageIndexes: number[];
}

export function buildMangaPageImageLoadIndexes(input: MangaPageImageWindowInput) {
  if (input.pageCount <= 0) {
    return [];
  }

  const currentPageIndex = clampPageIndex(input.currentPageIndex, input.pageCount);
  const activeIndexes = normalizePageIndexes(
    [currentPageIndex, ...input.activePageIndexes],
    input.pageCount,
  );
  const activeIndexSet = new Set(activeIndexes);
  const preloadIndexes = buildPreloadIndexSequence(
    input.pageCount,
    currentPageIndex,
    input.aheadLimit,
    input.behindLimit,
  ).filter((pageIndex) => !activeIndexSet.has(pageIndex));

  return [...activeIndexes, ...preloadIndexes];
}

export function buildMangaAdjacentPageImageLoadIndexes(
  input: MangaAdjacentPageImageWindowInput,
): MangaAdjacentPageImageLoadIndexes {
  if (input.currentPageCount <= 0) {
    return {
      nextPageIndexes: [],
      previousPageIndexes: [],
    };
  }

  const currentPageIndex = clampPageIndex(input.currentPageIndex, input.currentPageCount);
  const aheadLimit = normalizeCrossVolumePreloadLimit(input.aheadLimit, input.maxAheadCount);
  const behindLimit = normalizeCrossVolumePreloadLimit(input.behindLimit, input.maxBehindCount);
  const currentAheadCount = input.currentPageCount - currentPageIndex - 1;
  const currentBehindCount = currentPageIndex;
  const nextPageCount = Math.min(
    Math.max(aheadLimit - currentAheadCount, 0),
    Math.max(input.nextPageCount, 0),
  );
  const previousPageCount = Math.min(
    Math.max(behindLimit - currentBehindCount, 0),
    Math.max(input.previousPageCount, 0),
  );

  return {
    nextPageIndexes: Array.from({length: nextPageCount}, (_value, index) => index),
    previousPageIndexes: Array.from(
      {length: previousPageCount},
      (_value, index) => input.previousPageCount - index - 1,
    ),
  };
}

export function buildMangaPageImageRetainedIndexSet(input: MangaPageImageWindowInput) {
  if (input.pageCount <= 0) {
    return new Set<number>();
  }

  const currentPageIndex = clampPageIndex(input.currentPageIndex, input.pageCount);
  const retainedIndexes = buildRetainedIndexSet(
    input.pageCount,
    currentPageIndex,
    input.aheadLimit,
    input.behindLimit,
  );

  for (const activePageIndex of normalizePageIndexes(input.activePageIndexes, input.pageCount)) {
    retainedIndexes.add(activePageIndex);
  }

  return retainedIndexes;
}

export function trimMangaPageImageCache(input: {
  activePageIndexes: number[];
  aheadLimit: number;
  behindLimit: number;
  cache: Map<string, MangaPageImageCacheEntry>;
  currentPageIndex: number;
  maxImageBytes: number | null;
  pages: MangaReaderPage[];
  releaseEntry: (entry: MangaPageImageCacheEntry) => void;
  retainedImageUrls?: Set<string>;
}) {
  const removedImageUrls: string[] = [];
  const retainedImageUrls = getMangaPageImageUrls(
    input.pages,
    buildMangaPageImageRetainedIndexSet({
      activePageIndexes: input.activePageIndexes,
      aheadLimit: input.aheadLimit,
      behindLimit: input.behindLimit,
      currentPageIndex: input.currentPageIndex,
      pageCount: input.pages.length,
    }),
  );

  for (const retainedImageUrl of input.retainedImageUrls ?? []) {
    retainedImageUrls.add(retainedImageUrl);
  }

  const activeImageUrls = getMangaPageImageUrls(
    input.pages,
    new Set(buildMangaPageImageLoadIndexes({
      activePageIndexes: input.activePageIndexes,
      aheadLimit: 0,
      behindLimit: 0,
      currentPageIndex: input.currentPageIndex,
      pageCount: input.pages.length,
    })),
  );

  for (const [imageUrl, entry] of input.cache) {
    if (retainedImageUrls.has(imageUrl)) {
      continue;
    }

    input.releaseEntry(entry);
    input.cache.delete(imageUrl);
    removedImageUrls.push(imageUrl);
  }

  if (input.maxImageBytes === null) {
    return removedImageUrls;
  }

  while (sumMangaPageImageCacheBytes(input.cache) > input.maxImageBytes) {
    const removableEntry = findFarthestRemovableMangaPageImageEntry(
      input.cache,
      input.currentPageIndex,
      activeImageUrls,
    );

    if (!removableEntry) {
      return removedImageUrls;
    }

    input.releaseEntry(removableEntry);
    input.cache.delete(removableEntry.imageUrl);
    removedImageUrls.push(removableEntry.imageUrl);
  }

  return removedImageUrls;
}

export function sumMangaPageImageCacheBytes(cache: Map<string, MangaPageImageCacheEntry>) {
  let totalBytes = 0;

  for (const entry of cache.values()) {
    if (entry.status === 'loaded') {
      totalBytes += entry.estimatedBytes;
    }
  }

  return totalBytes;
}

export function releaseMangaReaderPageImageEntry(entry: MangaPageImageCacheEntry) {
  entry.abortController?.abort();

  if (entry.objectUrl) {
    URL.revokeObjectURL(entry.objectUrl);
  }
}

export function releaseFailedMangaReaderPageImages(
  cache: Map<string, MangaPageImageCacheEntry>,
  releaseEntry: (entry: MangaPageImageCacheEntry) => void,
) {
  const releasedImageUrls: string[] = [];

  for (const [imageUrl, entry] of cache) {
    if (entry.status !== 'error') {
      continue;
    }

    releaseEntry(entry);
    cache.delete(imageUrl);
    releasedImageUrls.push(imageUrl);
  }

  return releasedImageUrls;
}

export function toMangaPageImageCacheBudgetBytes(limitInMegabytes: number) {
  if (limitInMegabytes === -1) {
    return null;
  }

  return limitInMegabytes * 1024 * 1024;
}

const maxRawSourceCacheEntries = 16;
const maxRawSourceCacheBytes = 32 * 1024 * 1024;
const rawSourceBlobCache = new Map<string, Blob>();
const inflightRawSourceLoads = new Map<string, Promise<Blob>>();
let rawSourceCacheBytes = 0;

export function clearRawMangaSourceCache() {
  rawSourceBlobCache.clear();
  inflightRawSourceLoads.clear();
  rawSourceCacheBytes = 0;
}

export async function loadMangaReaderPageImage(
  imageUrl: string,
  signal: AbortSignal,
  onProgress: (progress: MangaReaderPageImageProgress) => void,
  parts?: MangaReaderPagePart[],
): Promise<LoadedMangaReaderPageImage> {
  if (parts && parts.length === 1 && !parts[0].crop) {
    return fetchAndDecodeDirectImage(parts[0].imageUrl, signal, onProgress);
  }

  if (parts && parts.length > 0 && canRenderPartsOnClient()) {
    return loadAndComposeMangaPageParts(parts, signal, onProgress);
  }

  return fetchAndDecodeDirectImage(imageUrl, signal, onProgress);
}

function canRenderPartsOnClient() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

async function fetchAndDecodeDirectImage(
  imageUrl: string,
  signal: AbortSignal,
  onProgress: (progress: MangaReaderPageImageProgress) => void,
): Promise<LoadedMangaReaderPageImage> {
  const startedAt = performance.now();
  const {blob, totalBytes} = await fetchImageBlobWithProgress(imageUrl, signal, startedAt, onProgress);
  const completedAt = performance.now();
  const objectUrl = URL.createObjectURL(blob);

  try {
    const decodedImage = await ensureMangaReaderPageImageDecoded(objectUrl, signal);

    return {
      estimatedBytes: estimateDecodedImageBytes(decodedImage),
      loadedBytes: blob.size,
      objectUrl,
      speedBytesPerSecond: calculateBytesPerSecond(blob.size, startedAt, completedAt),
      totalBytes: blob.size > 0 ? blob.size : totalBytes,
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function loadAndComposeMangaPageParts(
  parts: MangaReaderPagePart[],
  signal: AbortSignal,
  onProgress: (progress: MangaReaderPageImageProgress) => void,
): Promise<LoadedMangaReaderPageImage> {
  const startedAt = performance.now();
  const uniqueUrls = [...new Set(parts.map((part) => part.imageUrl))];
  const partProgressByUrl = new Map<string, {loaded: number; total: number | null}>();
  const reportAggregateProgress = () => {
    let loadedBytes = 0;
    let totalBytes: number | null = 0;

    for (const progress of partProgressByUrl.values()) {
      loadedBytes += progress.loaded;
      if (progress.total === null || totalBytes === null) {
        totalBytes = null;
      } else {
        totalBytes += progress.total;
      }
    }

    onProgress({
      loadedBytes,
      speedBytesPerSecond: calculateBytesPerSecond(loadedBytes, startedAt, performance.now()),
      totalBytes,
    });
  };

  const fetchedBlobs = await Promise.all(
    uniqueUrls.map(async (url) => {
      const blob = await loadSharedRawSourceBlob(url, signal, (loaded, total) => {
        partProgressByUrl.set(url, {loaded, total});
        reportAggregateProgress();
      });
      partProgressByUrl.set(url, {loaded: blob.size, total: blob.size});
      reportAggregateProgress();
      return [url, blob] as const;
    }),
  );
  const blobByUrl = new Map(fetchedBlobs);

  throwIfAborted(signal);

  const temporaryObjectUrls: string[] = [];

  try {
    const decodedElementByUrl = new Map<string, HTMLImageElement>();

    await Promise.all(uniqueUrls.map(async (url) => {
      const blob = blobByUrl.get(url)!;
      const tempUrl = URL.createObjectURL(blob);
      temporaryObjectUrls.push(tempUrl);
      const imageElement = await loadDecodedHtmlImage(tempUrl, signal);
      decodedElementByUrl.set(url, imageElement);
    }));

    throwIfAborted(signal);

    const renderedBlob = await renderMangaPartsToBlob(parts, decodedElementByUrl);
    throwIfAborted(signal);

    const completedAt = performance.now();
    const totalLoadedBytes = uniqueUrls.reduce((sum, url) => sum + (blobByUrl.get(url)?.size ?? 0), 0);
    const objectUrl = URL.createObjectURL(renderedBlob);

    try {
      const decodedOutput = await ensureMangaReaderPageImageDecoded(objectUrl, signal);

      return {
        estimatedBytes: estimateDecodedImageBytes(decodedOutput),
        loadedBytes: totalLoadedBytes,
        objectUrl,
        speedBytesPerSecond: calculateBytesPerSecond(totalLoadedBytes, startedAt, completedAt),
        totalBytes: totalLoadedBytes,
      };
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  } finally {
    for (const tempUrl of temporaryObjectUrls) {
      URL.revokeObjectURL(tempUrl);
    }
  }
}

async function loadSharedRawSourceBlob(
  url: string,
  signal: AbortSignal,
  onProgress: (loadedBytes: number, totalBytes: number | null) => void,
): Promise<Blob> {
  throwIfAborted(signal);

  const cachedBlob = rawSourceBlobCache.get(url);

  if (cachedBlob) {
    rawSourceBlobCache.delete(url);
    rawSourceBlobCache.set(url, cachedBlob);
    return cachedBlob;
  }

  let inflightPromise = inflightRawSourceLoads.get(url);

  if (inflightPromise === undefined) {
    const startedAt = performance.now();
    inflightPromise = fetchImageBlobWithProgress(url, undefined, startedAt, (progress) => {
      onProgress(progress.loadedBytes, progress.totalBytes);
    })
      .then(({blob}) => {
        storeRawSourceBlob(url, blob);
        return blob;
      })
      .finally(() => {
        inflightRawSourceLoads.delete(url);
      });
    inflightRawSourceLoads.set(url, inflightPromise);
  }

  return raceWithAbortSignal(inflightPromise, signal);
}

function storeRawSourceBlob(url: string, blob: Blob) {
  if (blob.size > maxRawSourceCacheBytes) {
    return;
  }

  const existingBlob = rawSourceBlobCache.get(url);

  if (existingBlob) {
    rawSourceCacheBytes -= existingBlob.size;
    rawSourceBlobCache.delete(url);
  }

  rawSourceBlobCache.set(url, blob);
  rawSourceCacheBytes += blob.size;

  while (rawSourceBlobCache.size > maxRawSourceCacheEntries || rawSourceCacheBytes > maxRawSourceCacheBytes) {
    const oldest = rawSourceBlobCache.entries().next().value as [string, Blob] | undefined;

    if (!oldest) {
      break;
    }

    rawSourceBlobCache.delete(oldest[0]);
    rawSourceCacheBytes -= oldest[1].size;
  }
}

function raceWithAbortSignal<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }

  return new Promise<T>((resolve, reject) => {
    const handleAbort = () => {
      reject(createAbortError());
    };

    signal.addEventListener('abort', handleAbort, {once: true});
    promise.then(
      (value) => {
        signal.removeEventListener('abort', handleAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', handleAbort);
        reject(error);
      },
    );
  });
}

async function fetchImageBlobWithProgress(
  imageUrl: string,
  signal: AbortSignal | undefined,
  startedAt: number,
  onProgress: (progress: MangaReaderPageImageProgress) => void,
): Promise<{blob: Blob; totalBytes: number | null}> {
  const response = await fetch(imageUrl, {
    credentials: 'same-origin',
    ...(signal ? {signal} : {}),
  });

  if (!response.ok) {
    throw new Error('Manga page image request failed.');
  }

  const totalBytes = parseContentLength(response.headers.get('content-length'));
  const contentType = response.headers.get('content-type') ?? 'image/webp';

  if (!response.body) {
    const blob = await response.blob();

    if (signal) {
      throwIfAborted(signal);
    }

    return {blob, totalBytes: blob.size > 0 ? blob.size : totalBytes};
  }

  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let loadedBytes = 0;
  let lastProgressAt = startedAt;

  while (true) {
    const {done, value} = await reader.read();

    if (signal) {
      throwIfAborted(signal);
    }

    if (done) {
      break;
    }

    const chunk = new Uint8Array(value.byteLength);
    chunk.set(value);
    chunks.push(chunk.buffer);
    loadedBytes += value.byteLength;

    const now = performance.now();

    if (now - lastProgressAt >= 100) {
      onProgress({
        loadedBytes,
        speedBytesPerSecond: calculateBytesPerSecond(loadedBytes, startedAt, now),
        totalBytes,
      });
      lastProgressAt = now;
    }
  }

  onProgress({
    loadedBytes,
    speedBytesPerSecond: calculateBytesPerSecond(loadedBytes, startedAt, performance.now()),
    totalBytes,
  });

  return {
    blob: new Blob(chunks, {type: contentType}),
    totalBytes,
  };
}

function renderMangaPartsToBlob(
  parts: MangaReaderPagePart[],
  decodedElementByUrl: Map<string, HTMLImageElement>,
): Promise<Blob> {
  const resolvedParts = parts.map((part) => {
    const image = decodedElementByUrl.get(part.imageUrl)!;
    const sourceLeft = part.crop?.left ?? 0;
    const sourceTop = part.crop?.top ?? 0;
    const sourceWidth = part.crop?.width ?? (image.naturalWidth || part.width);
    const sourceHeight = part.crop?.height ?? (image.naturalHeight || part.height);

    return {
      image,
      sourceHeight,
      sourceLeft,
      sourceTop,
      sourceWidth,
    };
  });
  const outputHeight = Math.max(...resolvedParts.map((part) => part.sourceHeight));
  const scaledParts = resolvedParts.map((part) => ({
    ...part,
    drawHeight: outputHeight,
    drawWidth: part.sourceHeight === outputHeight
      ? part.sourceWidth
      : Math.max(1, Math.round(part.sourceWidth * outputHeight / part.sourceHeight)),
  }));
  const outputWidth = scaledParts.reduce((total, part) => total + part.drawWidth, 0);
  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = outputHeight;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, outputWidth, outputHeight);

  let offsetX = 0;

  for (const part of scaledParts) {
    context.drawImage(
      part.image,
      part.sourceLeft,
      part.sourceTop,
      part.sourceWidth,
      part.sourceHeight,
      offsetX,
      0,
      part.drawWidth,
      part.drawHeight,
    );
    offsetX += part.drawWidth;
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to encode composed manga page image.'));
      }
    }, 'image/jpeg', 0.92);
  });
}

function loadDecodedHtmlImage(objectUrl: string, signal: AbortSignal) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError());
      return;
    }

    const image = new Image();
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
      signal.removeEventListener('abort', handleAbort);
    };
    const handleAbort = () => {
      cleanup();
      reject(createAbortError());
    };

    image.onload = () => {
      void image.decode()
        .then(() => {
          cleanup();
          resolve(image);
        })
        .catch((error) => {
          cleanup();
          reject(error);
        });
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('Manga page image decode failed.'));
    };
    signal.addEventListener('abort', handleAbort, {once: true});
    image.src = objectUrl;
  });
}

function findFarthestRemovableMangaPageImageEntry(
  cache: Map<string, MangaPageImageCacheEntry>,
  currentPageIndex: number,
  activeImageUrls: Set<string>,
) {
  const candidateIndexes = Array.from(cache.values())
    .filter((entry) => entry.status === 'loaded')
    .filter((entry) => !activeImageUrls.has(entry.imageUrl))
    .map((entry) => entry.pageIndex);
  const [selectedIndex] = sortIndexesForEviction(candidateIndexes, currentPageIndex);

  if (selectedIndex === undefined) {
    return null;
  }

  return Array.from(cache.values()).find((entry) => entry.pageIndex === selectedIndex) ?? null;
}

function normalizePageIndexes(pageIndexes: number[], pageCount: number) {
  const normalizedIndexes: number[] = [];
  const seenIndexes = new Set<number>();

  for (const pageIndex of pageIndexes) {
    if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= pageCount || seenIndexes.has(pageIndex)) {
      continue;
    }

    normalizedIndexes.push(pageIndex);
    seenIndexes.add(pageIndex);
  }

  return normalizedIndexes;
}

function getMangaPageImageUrls(pages: MangaReaderPage[], pageIndexes: Set<number>) {
  const imageUrls = new Set<string>();

  for (const pageIndex of pageIndexes) {
    const imageUrl = pages[pageIndex]?.imageUrl;

    if (imageUrl) {
      imageUrls.add(imageUrl);
    }
  }

  return imageUrls;
}

function clampPageIndex(pageIndex: number, pageCount: number) {
  return Math.min(Math.max(pageIndex, 0), Math.max(pageCount - 1, 0));
}

function normalizeCrossVolumePreloadLimit(limit: number, maxCount: number) {
  const normalizedMaxCount = Math.max(maxCount, 0);

  return limit === -1
    ? normalizedMaxCount
    : Math.min(Math.max(limit, 0), normalizedMaxCount);
}

function ensureMangaReaderPageImageDecoded(objectUrl: string, signal: AbortSignal) {
  return new Promise<Pick<HTMLImageElement, 'naturalHeight' | 'naturalWidth'>>((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError());
      return;
    }

    const image = new Image();
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
      signal.removeEventListener('abort', handleAbort);
    };
    const handleAbort = () => {
      cleanup();
      reject(createAbortError());
    };

    image.onload = () => {
      void image.decode()
        .then(() => {
          cleanup();
          resolve({
            naturalHeight: image.naturalHeight,
            naturalWidth: image.naturalWidth,
          });
        })
        .catch((error) => {
          cleanup();
          reject(error);
        });
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('Manga page image decode failed.'));
    };
    signal.addEventListener('abort', handleAbort, {once: true});
    image.src = objectUrl;
  });
}

function parseContentLength(value: string | null) {
  if (!value) {
    return null;
  }

  const parsedValue = Number(value);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : null;
}

function calculateBytesPerSecond(loadedBytes: number, startedAt: number, measuredAt: number) {
  const elapsedSeconds = (measuredAt - startedAt) / 1000;

  return elapsedSeconds > 0 ? loadedBytes / elapsedSeconds : null;
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) {
    throw createAbortError();
  }
}

function createAbortError() {
  return new DOMException('The manga page image request was aborted.', 'AbortError');
}
