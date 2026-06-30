import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import type {MangaReaderPage} from '@/features/library/models/types';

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

interface MangaReaderPageImageEntry {
  abortController: AbortController | null;
  objectUrl: string | null;
  status: MangaReaderPageImageLoadState['status'];
}

interface MangaReaderPageImageProgress {
  loadedBytes: number;
  speedBytesPerSecond: number | null;
  totalBytes: number | null;
}

interface LoadedMangaReaderPageImage extends MangaReaderPageImageProgress {
  objectUrl: string;
}

interface UseMangaReaderPageImageLoaderInput {
  activePageIndexes: number[];
  pages: MangaReaderPage[];
}

const idleMangaReaderPageImageLoadState: MangaReaderPageImageLoadState = {
  loadedBytes: 0,
  objectUrl: null,
  speedBytesPerSecond: null,
  status: 'idle',
  totalBytes: null,
};

export function useMangaReaderPageImageLoader({
  activePageIndexes,
  pages,
}: UseMangaReaderPageImageLoaderInput) {
  const [loadStates, setLoadStates] = useState<Record<string, MangaReaderPageImageLoadState>>({});
  const entriesRef = useRef<Map<string, MangaReaderPageImageEntry>>(new Map());
  const activePageIndexKey = activePageIndexes.join(',');
  const activeImageUrls = useMemo(() => {
    const imageUrls = new Set<string>();

    for (const pageIndex of activePageIndexes) {
      const imageUrl = pages[pageIndex]?.imageUrl;

      if (imageUrl) {
        imageUrls.add(imageUrl);
      }
    }

    return [...imageUrls];
  }, [activePageIndexKey, pages]);
  const activeImageUrlKey = activeImageUrls.join('\n');

  const startImageLoad = useCallback((imageUrl: string) => {
    const existingEntry = entriesRef.current.get(imageUrl);

    if (existingEntry?.status === 'loading' || existingEntry?.status === 'loaded') {
      return;
    }

    const abortController = new AbortController();

    entriesRef.current.set(imageUrl, {
      abortController,
      objectUrl: null,
      status: 'loading',
    });
    setLoadStates((current) => ({
      ...current,
      [imageUrl]: {
        loadedBytes: 0,
        objectUrl: null,
        speedBytesPerSecond: null,
        status: 'loading',
        totalBytes: null,
      },
    }));

    void loadMangaReaderPageImage(imageUrl, abortController.signal, (progress) => {
      const entry = entriesRef.current.get(imageUrl);

      if (entry?.abortController !== abortController) {
        return;
      }

      setLoadStates((current) => ({
        ...current,
        [imageUrl]: {
          ...progress,
          objectUrl: null,
          status: 'loading',
        },
      }));
    })
      .then((loadedImage) => {
        const entry = entriesRef.current.get(imageUrl);

        if (entry?.abortController !== abortController) {
          URL.revokeObjectURL(loadedImage.objectUrl);
          return;
        }

        entriesRef.current.set(imageUrl, {
          abortController: null,
          objectUrl: loadedImage.objectUrl,
          status: 'loaded',
        });
        setLoadStates((current) => ({
          ...current,
          [imageUrl]: {
            ...loadedImage,
            status: 'loaded',
          },
        }));
      })
      .catch((loadError) => {
        if (isAbortError(loadError)) {
          return;
        }

        const entry = entriesRef.current.get(imageUrl);

        if (entry?.abortController !== abortController) {
          return;
        }

        entriesRef.current.set(imageUrl, {
          abortController: null,
          objectUrl: null,
          status: 'error',
        });
        setLoadStates((current) => ({
          ...current,
          [imageUrl]: {
            loadedBytes: current[imageUrl]?.loadedBytes ?? 0,
            objectUrl: null,
            speedBytesPerSecond: current[imageUrl]?.speedBytesPerSecond ?? null,
            status: 'error',
            totalBytes: current[imageUrl]?.totalBytes ?? null,
          },
        }));
      });
  }, []);

  useEffect(() => {
    const retainedImageUrls = new Set(activeImageUrls);
    const nextLoadStates: Record<string, MangaReaderPageImageLoadState> = {};
    let shouldUpdateLoadStates = false;

    for (const imageUrl of Object.keys(loadStates)) {
      const loadState = loadStates[imageUrl];

      if (retainedImageUrls.has(imageUrl)) {
        nextLoadStates[imageUrl] = loadState;
      } else {
        shouldUpdateLoadStates = true;
      }
    }

    for (const imageUrl of [...entriesRef.current.keys()]) {
      if (!retainedImageUrls.has(imageUrl)) {
        releaseMangaReaderPageImageEntry(entriesRef.current, imageUrl);
      }
    }

    if (shouldUpdateLoadStates) {
      setLoadStates(nextLoadStates);
    }
  }, [activeImageUrlKey, activeImageUrls, loadStates]);

  useEffect(() => {
    for (const imageUrl of activeImageUrls) {
      startImageLoad(imageUrl);
    }
  }, [activeImageUrls, startImageLoad]);

  useEffect(() => () => {
    for (const imageUrl of [...entriesRef.current.keys()]) {
      releaseMangaReaderPageImageEntry(entriesRef.current, imageUrl);
    }
  }, []);

  function getPageImageLoadState(page: MangaReaderPage | undefined): MangaReaderPageImageLoadState {
    if (!page) {
      return idleMangaReaderPageImageLoadState;
    }

    return loadStates[page.imageUrl] ?? idleMangaReaderPageImageLoadState;
  }

  return {
    getPageImageLoadState,
  };
}

async function loadMangaReaderPageImage(
  imageUrl: string,
  signal: AbortSignal,
  onProgress: (progress: MangaReaderPageImageProgress) => void,
): Promise<LoadedMangaReaderPageImage> {
  const response = await fetch(imageUrl, {
    credentials: 'same-origin',
    signal,
  });

  if (!response.ok) {
    throw new Error('Manga page image request failed.');
  }

  const totalBytes = parseContentLength(response.headers.get('content-length'));
  const startedAt = performance.now();

  if (!response.body) {
    const blob = await response.blob();

    throwIfAborted(signal);

    const objectUrl = URL.createObjectURL(blob);

    try {
      await ensureMangaReaderPageImageDecoded(objectUrl, signal);
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }

    return {
      loadedBytes: blob.size,
      objectUrl,
      speedBytesPerSecond: calculateBytesPerSecond(blob.size, startedAt, performance.now()),
      totalBytes: blob.size > 0 ? blob.size : totalBytes,
    };
  }

  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let loadedBytes = 0;
  let lastProgressAt = startedAt;

  while (true) {
    const {done, value} = await reader.read();

    throwIfAborted(signal);

    if (done) {
      break;
    }

    chunks.push(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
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

  const completedAt = performance.now();

  onProgress({
    loadedBytes,
    speedBytesPerSecond: calculateBytesPerSecond(loadedBytes, startedAt, completedAt),
    totalBytes,
  });

  const objectUrl = URL.createObjectURL(new Blob(chunks, {
    type: response.headers.get('content-type') ?? 'image/webp',
  }));

  try {
    await ensureMangaReaderPageImageDecoded(objectUrl, signal);
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }

  return {
    loadedBytes,
    objectUrl,
    speedBytesPerSecond: calculateBytesPerSecond(loadedBytes, startedAt, completedAt),
    totalBytes,
  };
}

function releaseMangaReaderPageImageEntry(entries: Map<string, MangaReaderPageImageEntry>, imageUrl: string) {
  const entry = entries.get(imageUrl);

  if (!entry) {
    return;
  }

  entry.abortController?.abort();

  if (entry.objectUrl) {
    URL.revokeObjectURL(entry.objectUrl);
  }

  entries.delete(imageUrl);
}

function ensureMangaReaderPageImageDecoded(objectUrl: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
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
      cleanup();
      resolve();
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

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}
