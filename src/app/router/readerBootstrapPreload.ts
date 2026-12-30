import type {
  MangaReaderPayload,
  ReaderBootstrapPayload,
  ReadingProgress,
} from '@/features/library/models/types';
import {readBookMangaReaderAppearanceOverrides} from '@/features/reader/models/mangaReaderAppearanceSettings';
import {
  primeMangaReader,
  primeTextReader,
} from '@/features/reader/models/readerRoutePayloadCache';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {ReaderBootstrapQueryOptions} from '@/services/library/readerGateway';
import {writeRouteDataCache} from '@/services/library/routeDataCache';
import {
  seedMangaReaderAppearanceSettingsCache,
  seedReaderAppearanceSettingsCache,
  seedReaderCacheSettingsCache,
} from '@/services/library/settingsGateway';

import {getBookDetailRouteCacheKey} from './catalogRouteCache';

const mangaPrewarmImageCount = 2;
const bootstrapCacheTtlMs = 5_000;
const maxCachedBootstrapEntries = 8;
const warmedImageUrls = new Set<string>();
const inFlightBootstrapRequests = new Map<string, Promise<ReaderBootstrapPayload>>();
const recentBootstrapResults = new Map<string, {expiresAt: number; payload: ReaderBootstrapPayload}>();
let readerRouteChunkPromise: Promise<unknown> | null = null;

export function clearReaderBootstrapPreloadCache() {
  inFlightBootstrapRequests.clear();
  recentBootstrapResults.clear();
}

export function preloadReaderRouteChunk() {
  if (readerRouteChunkPromise === null) {
    readerRouteChunkPromise = import('@/app/router/routes/ReaderRoute').catch(() => {
      readerRouteChunkPromise = null;
    });
  }

  return readerRouteChunkPromise;
}

export function loadReaderBootstrap(
  bookId: string,
  options: Omit<ReaderBootstrapQueryOptions, 'viewportWidth'> = {},
): Promise<ReaderBootstrapPayload> {
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : undefined;
  const localMangaOverrides = typeof window !== 'undefined'
    ? readBookMangaReaderAppearanceOverrides(bookId)
    : {};
  const queryOptions: ReaderBootstrapQueryOptions = {
    ...options,
    ...(options.pageLayout === undefined &&
      localMangaOverrides.pageLayoutMode &&
      localMangaOverrides.pageLayoutMode !== 'adaptive'
      ? {pageLayout: localMangaOverrides.pageLayoutMode}
      : {}),
    ...(options.pageTurnDirection === undefined && localMangaOverrides.pageTurnDirection
      ? {pageTurnDirection: localMangaOverrides.pageTurnDirection}
      : {}),
    ...(options.doublePageIncludesCover === undefined &&
      localMangaOverrides.doublePageIncludesCover !== undefined
      ? {doublePageIncludesCover: localMangaOverrides.doublePageIncludesCover}
      : {}),
    viewportWidth,
  };
  const requestKey = buildBootstrapRequestKey(bookId, queryOptions);
  const now = Date.now();
  const cached = recentBootstrapResults.get(requestKey);

  if (cached !== undefined) {
    if (cached.expiresAt > now) {
      return Promise.resolve(cached.payload);
    }

    recentBootstrapResults.delete(requestKey);
  }

  const existing = inFlightBootstrapRequests.get(requestKey);

  if (existing !== undefined) {
    return existing;
  }

  const request = libraryGateway.getReaderBootstrap(bookId, queryOptions)
    .then((payload) => {
      hydrateReaderBootstrapCaches(payload, queryOptions);
      rememberBootstrapResult(requestKey, payload);
      return payload;
    })
    .finally(() => {
      if (inFlightBootstrapRequests.get(requestKey) === request) {
        inFlightBootstrapRequests.delete(requestKey);
      }
    });

  inFlightBootstrapRequests.set(requestKey, request);
  return request;
}

export function warmStartupReaderBootstrap(bookId: string, resolveSeries = true) {
  void preloadReaderRouteChunk();
  void loadReaderBootstrap(bookId, {resolveSeries}).catch(() => undefined);
}

function rememberBootstrapResult(requestKey: string, payload: ReaderBootstrapPayload) {
  const now = Date.now();
  recentBootstrapResults.set(requestKey, {
    expiresAt: now + bootstrapCacheTtlMs,
    payload,
  });

  if (recentBootstrapResults.size <= maxCachedBootstrapEntries) {
    return;
  }

  for (const [key, entry] of recentBootstrapResults.entries()) {
    if (entry.expiresAt <= now || recentBootstrapResults.size > maxCachedBootstrapEntries) {
      recentBootstrapResults.delete(key);
    }
  }
}

export function hydrateReaderBootstrapCaches(
  payload: ReaderBootstrapPayload,
  options: ReaderBootstrapQueryOptions = {},
) {
  const targetBookId = payload.targetBookId;
  writeRouteDataCache(getBookDetailRouteCacheKey(targetBookId), {book: payload.book});
  libraryGateway.seedReadingProgressFromBootstrap(targetBookId, payload.progress);
  seedReaderCacheSettingsCache(payload.cacheSettings);

  if (payload.appearance.bookType === 'manga') {
    seedMangaReaderAppearanceSettingsCache(
      payload.book.shelfId,
      payload.appearance.globalSettings,
      payload.appearance.shelfSettings,
    );

    if ('pages' in payload.reader && payload.resolvedMangaOptions) {
      const requestedVolumeId = options.volumeId ?? payload.progress?.chapterId ?? null;
      primeMangaReader(
        {
          bookId: targetBookId,
          doublePageIncludesCover: payload.resolvedMangaOptions.doublePageIncludesCover,
          pageLayout: payload.resolvedMangaOptions.pageLayout,
          pageTurnDirection: payload.resolvedMangaOptions.pageTurnDirection,
          volumeId: requestedVolumeId,
        },
        payload.reader,
      );
      if (requestedVolumeId !== payload.reader.selectedVolumeId) {
        primeMangaReader(
          {
            bookId: targetBookId,
            doublePageIncludesCover: payload.resolvedMangaOptions.doublePageIncludesCover,
            pageLayout: payload.resolvedMangaOptions.pageLayout,
            pageTurnDirection: payload.resolvedMangaOptions.pageTurnDirection,
            volumeId: payload.reader.selectedVolumeId,
          },
          payload.reader,
        );
      }
      prewarmMangaPageImages(payload.reader, payload.progress);
    }
    return;
  }

  seedReaderAppearanceSettingsCache(
    payload.book.shelfId,
    payload.appearance.globalSettings,
    payload.appearance.shelfSettings,
  );

  if ('chapterParagraphs' in payload.reader) {
    const requestedChapterId = options.chapterId ?? payload.progress?.chapterId ?? null;
    primeTextReader(payload.reader, requestedChapterId);
    if (requestedChapterId !== null) {
      primeTextReader(payload.reader, null);
    }
  }
}

export function prewarmMangaPageImages(
  reader: MangaReaderPayload,
  progress: ReadingProgress | null,
) {
  if (typeof Image === 'undefined' || reader.pages.length === 0) {
    return;
  }

  const startIndex = resolveMangaStartDisplayIndex(reader, progress);
  const targets = reader.pages.slice(startIndex, startIndex + mangaPrewarmImageCount);

  for (const page of targets) {
    if (!page.imageUrl || warmedImageUrls.has(page.imageUrl)) {
      continue;
    }

    warmedImageUrls.add(page.imageUrl);
    if (warmedImageUrls.size > 48) {
      const oldest = warmedImageUrls.values().next().value;
      if (oldest) warmedImageUrls.delete(oldest);
    }

    const image = new Image();
    image.decoding = 'async';
    image.src = page.imageUrl;
  }
}

function resolveMangaStartDisplayIndex(
  reader: MangaReaderPayload,
  progress: ReadingProgress | null,
) {
  if (!progress || progress.chapterId !== reader.selectedVolumeId) {
    return 0;
  }

  const sourcePageIndex = Math.max(0, Math.trunc(progress.paragraphIndex));
  const sourcePageOffset = Math.max(0, Math.trunc(progress.paragraphOffsetPx));
  const matches = reader.pages.filter((page) => page.sourcePageIndexes.includes(sourcePageIndex));

  if (matches.length === 0) {
    return 0;
  }

  const matched = matches[Math.min(sourcePageOffset, matches.length - 1)];
  return matched?.index ?? 0;
}

function buildBootstrapRequestKey(bookId: string, options: ReaderBootstrapQueryOptions) {
  return [
    bookId,
    options.resolveSeries ? 'series' : 'direct',
    options.chapterId ?? '',
    options.volumeId ?? '',
    options.pageLayout ?? '',
    options.pageTurnDirection ?? '',
    options.doublePageIncludesCover ?? '',
    options.viewportWidth ? Math.round(options.viewportWidth) : '',
  ].join('|');
}
