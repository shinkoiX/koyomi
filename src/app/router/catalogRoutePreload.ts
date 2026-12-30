import type {
  BookBase,
  BookChaptersPayload,
} from '@/features/library/models/types';
import {
  mergeMangaReaderAppearanceSettings,
  type MangaReaderResolvedPageLayout,
} from '@/features/reader/config/mangaAppearanceSettings';
import {readBookMangaReaderAppearanceOverrides} from '@/features/reader/models/mangaReaderAppearanceSettings';
import {
  prefetchMangaReaderRoutePayload,
  prefetchTextReaderRoutePayload,
} from '@/features/reader/models/readerRoutePayloadCache';
import {libraryGateway} from '@/services/library/libraryGateway';
import {prefetchRouteData} from '@/services/library/routeDataCache';

import {
  loadReaderBootstrap,
  preloadReaderRouteChunk,
} from './readerBootstrapPreload';
import {
  getBookChaptersRouteCacheKey,
  getBookDetailRouteCacheKey,
  getShelfCatalogRouteCacheKey,
  initialCatalogPageLimit,
} from './catalogRouteCache';

export function prefetchBookRouteData(bookId: string) {
  return Promise.all([
    prefetchRouteData(
      getBookDetailRouteCacheKey(bookId),
      () => libraryGateway.getBookDetail(bookId),
    ),
    prefetchRouteData<BookChaptersPayload>(
      getBookChaptersRouteCacheKey(bookId),
      () => libraryGateway.getBookChapters(bookId),
    ),
  ]);
}

export async function prefetchReaderBookRouteData(bookId: string) {
  const [bookDetail] = await prefetchBookRouteData(bookId);

  await prefetchReaderRouteData(bookDetail.book);
}

export function prefetchShelfRouteData(shelfId: string) {
  return prefetchRouteData(
    getShelfCatalogRouteCacheKey(shelfId),
    () => libraryGateway.getShelfCatalogPage(shelfId, {
      limit: initialCatalogPageLimit,
      offset: 0,
    }),
  );
}

export function prefetchShelfCollectionRouteData(
  shelfId: string,
  collectionId: string,
) {
  return libraryGateway.getShelfCollectionDetail(shelfId, collectionId);
}

export function warmBookRouteData(bookId: string) {
  void prefetchBookRouteData(bookId).catch(() => undefined);
}

export function warmShelfRouteData(shelfId: string) {
  void prefetchShelfRouteData(shelfId).catch(() => undefined);
}

export function warmShelfCollectionRouteData(
  shelfId: string,
  collectionId: string,
) {
  void prefetchShelfCollectionRouteData(shelfId, collectionId)
    .catch(() => undefined);
}

export function warmReaderRouteData(book: BookBase) {
  void preloadReaderRouteChunk();
  void prefetchReaderRouteData(book).catch(() => undefined);
}

async function prefetchReaderRouteData(book: BookBase) {
  try {
    await loadReaderBootstrap(book.id, {resolveSeries: false});
    return;
  } catch {
    // Fall back to legacy parallel prefetch when bootstrap is unavailable.
  }

  const readerCacheSettingsRequest = libraryGateway.getReaderCacheSettings();
  const progressRequest = libraryGateway.getReadingProgress(book.id);

  if (book.bookType !== 'Manga') {
    const progress = await progressRequest;
    const targetChapterId = progress?.chapterId ?? null;

    await Promise.all([
      readerCacheSettingsRequest,
      libraryGateway.getReaderAppearanceSettings(),
      libraryGateway.getShelfReaderAppearanceSettings(book.shelfId),
      prefetchTextReaderRoutePayload(
        book.id,
        targetChapterId,
        () => libraryGateway.getReaderBook(book.id, {
          chapterId: targetChapterId ?? undefined,
        }),
      ),
    ]);
    return;
  }

  const [options, progress] = await Promise.all([
    getMangaPreloadOptions(book.id, book.shelfId),
    progressRequest,
    readerCacheSettingsRequest,
  ]);
  await prefetchMangaReaderRoutePayload({
    bookId: book.id, ...options, volumeId: progress?.chapterId ?? null,
  }, () => libraryGateway.getMangaReaderBook(book.id, {
    ...options, volumeId: progress?.chapterId ?? undefined,
  }));
}

export async function getMangaPreloadOptions(bookId: string, shelfId: string) {
  const [global, shelf] = await Promise.all([
    libraryGateway.getMangaReaderAppearanceSettings(),
    libraryGateway.getShelfMangaReaderAppearanceSettings(shelfId),
  ]);
  const settings = mergeMangaReaderAppearanceSettings(shelf ?? global, readBookMangaReaderAppearanceOverrides(bookId));
  return {
    pageLayout: resolveMangaReaderPreloadPageLayout(settings.pageLayoutMode),
    pageTurnDirection: settings.pageTurnDirection,
    doublePageIncludesCover: settings.doublePageIncludesCover,
  };
}

function resolveMangaReaderPreloadPageLayout(
  pageLayoutMode: 'adaptive' | MangaReaderResolvedPageLayout,
): MangaReaderResolvedPageLayout {
  if (pageLayoutMode !== 'adaptive') {
    return pageLayoutMode;
  }

  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(min-width: 1024px)').matches
    ? 'double'
    : 'single';
}
