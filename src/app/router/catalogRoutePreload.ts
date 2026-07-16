import type {
  BookBase,
  BookChapter,
  HomeCatalogPayload,
  PaginatedCatalogPayload,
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
import {
  favoriteCatalogRouteCacheKey,
  getBookChaptersRouteCacheKey,
  getBookDetailRouteCacheKey,
  getShelfCatalogRouteCacheKey,
  homeCatalogRouteCacheKey,
  initialCatalogPageLimit,
  libraryCatalogRouteCacheKey,
  settingsShelvesRouteCacheKey,
  type PaginatedRouteCache,
} from '@/services/library/catalogRouteCache';
import {libraryGateway} from '@/services/library/libraryGateway';
import {prefetchRouteData} from '@/services/library/routeDataCache';

const startupShelfPreloadLimit = 10;
const startupShelfPreloadConcurrency = 4;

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

export function prefetchShelfCollectionRouteData(shelfId: string, collectionId: string) {
  return libraryGateway.getShelfCollectionDetail(shelfId, collectionId);
}

export function warmBookRouteData(bookId: string) {
  void prefetchBookRouteData(bookId).catch(() => undefined);
}

export function warmShelfRouteData(shelfId: string) {
  void prefetchShelfRouteData(shelfId).catch(() => undefined);
}

export function warmShelfCollectionRouteData(shelfId: string, collectionId: string) {
  void prefetchShelfCollectionRouteData(shelfId, collectionId).catch(() => undefined);
}

export function warmReaderRouteData(book: BookBase) {
  void prefetchReaderRouteData(book).catch(() => undefined);
}

export async function prefetchPrimaryCatalogRoutes(
  options: {warmCurrentReader?: boolean} = {},
) {
  const homePromise = prefetchRouteData(
    homeCatalogRouteCacheKey,
    () => libraryGateway.getHomeCatalog(),
  );
  const primaryRequests = [
    homePromise,
    prefetchInitialCatalogPage(
      libraryCatalogRouteCacheKey,
      (offset, limit) => libraryGateway.getLibraryCatalogPage({limit, offset}),
    ),
    prefetchInitialCatalogPage(
      favoriteCatalogRouteCacheKey,
      (offset, limit) => libraryGateway.getFavoriteCatalogPage({limit, offset}),
    ),
    prefetchRouteData(
      settingsShelvesRouteCacheKey,
      () => libraryGateway.getSettingsShelfCards(),
    ),
  ];
  const results = await Promise.allSettled(primaryRequests);
  const home = results[0].status === 'fulfilled'
    ? results[0].value as HomeCatalogPayload
    : null;

  if (!home) {
    return;
  }

  const shelfIds = home.shelves
    .slice(0, startupShelfPreloadLimit)
    .map((shelf) => shelf.id);
  const followUpRequests: Array<() => Promise<unknown>> = shelfIds.map((shelfId) => (
    () => prefetchShelfRouteData(shelfId)
  ));

  if (home.currentlyReading && options.warmCurrentReader !== false) {
    followUpRequests.unshift(
      () => Promise.all([
        prefetchBookRouteData(home.currentlyReading!.id),
        prefetchReaderRouteData(home.currentlyReading!),
      ]),
    );
  }

  await runWithConcurrency(followUpRequests, startupShelfPreloadConcurrency);
}

export function prefetchInitialCatalogRoute(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);

  if (segments[0] === 'read' && segments[1]) {
    return prefetchReaderBookRouteData(decodeURIComponent(segments[1]));
  }

  if (segments[0] === 'book' && segments[1]) {
    return prefetchBookRouteData(decodeURIComponent(segments[1])).then(() => undefined);
  }

  if (segments[0] === 'shelf' && segments[1]) {
    const shelfId = decodeURIComponent(segments[1]);
    const collectionId = segments[2] === 'collection' && segments[3]
      ? decodeURIComponent(segments[3])
      : null;

    return Promise.all([
      prefetchShelfRouteData(shelfId),
      collectionId
        ? prefetchShelfCollectionRouteData(shelfId, collectionId)
        : Promise.resolve(),
    ]).then(() => undefined);
  }

  return Promise.resolve();
}

async function prefetchReaderRouteData(book: BookBase) {
  const readerCacheSettingsRequest = libraryGateway.getReaderCacheSettings();
  const progressRequest = libraryGateway.getReadingProgress(book.id);

  if (book.bookType !== 'Manga') {
    const appearanceRequests = [
      libraryGateway.getReaderAppearanceSettings(),
      libraryGateway.getShelfReaderAppearanceSettings(book.shelfId),
    ];
    const progress = await progressRequest;
    const chapterIds = new Set<string | null>([
      null,
      progress?.chapterId ?? null,
    ]);

    await Promise.all([
      readerCacheSettingsRequest,
      ...appearanceRequests,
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
  const pageLayout = resolveMangaReaderPreloadPageLayout(settings.pageLayoutMode);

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

  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 1024px)').matches
    ? 'double'
    : 'single';
}

function prefetchInitialCatalogPage<T>(
  cacheKey: string,
  loadPage: (offset: number, limit: number) => Promise<PaginatedCatalogPayload<T>>,
) {
  return prefetchRouteData<PaginatedRouteCache<T>>(cacheKey, async () => {
    const page = await loadPage(0, initialCatalogPageLimit);

    return {
      items: page.items,
      page,
    };
  });
}

async function runWithConcurrency(
  requests: Array<() => Promise<unknown>>,
  concurrency: number,
) {
  let nextRequestIndex = 0;
  const workers = Array.from(
    {length: Math.min(concurrency, requests.length)},
    async () => {
      while (nextRequestIndex < requests.length) {
        const request = requests[nextRequestIndex];
        nextRequestIndex += 1;

        try {
          await request();
        } catch {
          // Startup preloading is best-effort; route-level retry remains authoritative.
        }
      }
    },
  );

  await Promise.all(workers);
}
