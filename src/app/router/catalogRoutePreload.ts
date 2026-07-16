import type {
  BookBase,
  BookChapter,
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
    prefetchRouteData<BookChapter[]>(
      getBookChaptersRouteCacheKey(bookId),
      async () => (await libraryGateway.getBookChapters(bookId)).chapters,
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
  void prefetchReaderRouteData(book).catch(() => undefined);
}

async function prefetchReaderRouteData(book: BookBase) {
  const readerCacheSettingsRequest = libraryGateway.getReaderCacheSettings();
  const progressRequest = libraryGateway.getReadingProgress(book.id);

  if (book.bookType !== 'Manga') {
    const progress = await progressRequest;
    const chapterIds = new Set<string | null>([
      null,
      progress?.chapterId ?? null,
    ]);

    await Promise.all([
      readerCacheSettingsRequest,
      libraryGateway.getReaderAppearanceSettings(),
      libraryGateway.getShelfReaderAppearanceSettings(book.shelfId),
      ...Array.from(chapterIds, (chapterId) => (
        prefetchTextReaderRoutePayload(
          book.id,
          chapterId,
          () => libraryGateway.getReaderBook(book.id, {
            chapterId: chapterId ?? undefined,
          }),
        )
      )),
    ]);
    return;
  }

  const [globalSettings, shelfSettings, progress] = await Promise.all([
    libraryGateway.getMangaReaderAppearanceSettings(),
    libraryGateway.getShelfMangaReaderAppearanceSettings(book.shelfId),
    progressRequest,
    readerCacheSettingsRequest,
  ]);
  const settings = mergeMangaReaderAppearanceSettings(
    shelfSettings ?? globalSettings,
    readBookMangaReaderAppearanceOverrides(book.id),
  );
  const pageLayout = resolveMangaReaderPreloadPageLayout(
    settings.pageLayoutMode,
  );

  await prefetchMangaReaderRoutePayload({
    bookId: book.id,
    doublePageIncludesCover: settings.doublePageIncludesCover,
    pageLayout,
    pageTurnDirection: settings.pageTurnDirection,
    volumeId: progress?.chapterId ?? null,
  }, () => libraryGateway.getMangaReaderBook(book.id, {
    doublePageIncludesCover: settings.doublePageIncludesCover,
    pageLayout,
    pageTurnDirection: settings.pageTurnDirection,
    volumeId: progress?.chapterId ?? undefined,
  }));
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
