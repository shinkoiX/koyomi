import type {
  BookDetailPayload,
  HomeCatalogPayload,
  LibraryBook,
  LibraryCatalogItem,
  ShelfCatalogPayload,
} from '@/features/library/models/types';
import {
  createRouteDataCacheRollback,
  findRouteDataCache,
  readRouteDataCache,
  updateRouteDataCache,
} from '@/services/library/routeDataCache';

import {
  catalogRouteCacheKeys,
  type PaginatedRouteCache,
} from './catalogRouteCache';
import {toShelfCatalogCacheKey} from './catalogRouteCacheInvalidation';

export interface BookCacheUpdate {
  book: LibraryBook | null;
  rollback: () => boolean;
  shelfId: string | null;
}

export function updateCachedBookFavorite(
  bookId: string,
  isFavorite: boolean,
): BookCacheUpdate {
  const book = findCachedBook(bookId);
  const shelfId = book?.shelfId ?? null;
  const cacheRollback = createRouteDataCacheRollback(
    (key) => isBookMutationCacheKey(key, bookId, shelfId),
  );

  patchCachedBook(bookId, {isFavorite}, shelfId);

  if (isFavorite) {
    if (book) {
      addFavoriteBook({...book, isFavorite: true});
    }
  } else {
    removeFavoriteBook(bookId);
  }

  cacheRollback.seal();
  return {book, rollback: cacheRollback.rollback, shelfId};
}

export function updateCachedBookCompletion(
  bookId: string,
  isCompleted: boolean,
): BookCacheUpdate {
  const book = findCachedBook(bookId);
  const shelfId = book?.shelfId ?? null;
  const cacheRollback = createRouteDataCacheRollback(
    (key) => isBookMutationCacheKey(key, bookId, shelfId),
  );

  patchCachedBook(bookId, {isCompleted}, shelfId);
  updateRouteDataCache<HomeCatalogPayload>(
    catalogRouteCacheKeys.home,
    (current) => ({
      ...current,
      currentlyReading: current.currentlyReading?.id === bookId
        ? {...current.currentlyReading, isCompleted}
        : current.currentlyReading,
      recentlyReading: current.recentlyReading.map((entry) =>
        entry.id === bookId ? {...entry, isCompleted} : entry),
    }),
  );

  cacheRollback.seal();
  return {book, rollback: cacheRollback.rollback, shelfId};
}

export function findCachedBook(bookId: string) {
  const detail = readRouteDataCache<BookDetailPayload>(`book:${bookId}`);

  if (detail?.book) {
    return detail.book;
  }

  const library = readRouteDataCache<PaginatedRouteCache<LibraryCatalogItem>>(
    catalogRouteCacheKeys.library,
  );
  const libraryBook = library?.items.find(
    (item): item is Extract<LibraryCatalogItem, {type: 'book'}> =>
      item.type === 'book' && item.book.id === bookId,
  )?.book;

  if (libraryBook) {
    return libraryBook;
  }

  const favorite = readRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
  )?.items.find((book) => book.id === bookId);

  if (favorite) {
    return favorite;
  }

  return findRouteDataCache<LibraryBook>((key, data) => {
    if (!key.startsWith('shelf:') || !key.endsWith(':catalog')) {
      return null;
    }

    const shelf = data as ShelfCatalogPayload;
    return shelf.books.items.find((book) => book.id === bookId) ?? null;
  });
}

function patchCachedBook(
  bookId: string,
  patch: Partial<Pick<LibraryBook, 'isCompleted' | 'isFavorite'>>,
  shelfId: string | null,
) {
  updateRouteDataCache<PaginatedRouteCache<LibraryCatalogItem>>(
    catalogRouteCacheKeys.library,
    (current) => updatePaginatedCache(
      current,
      current.items.map((item) => (
        item.type === 'book' && item.book.id === bookId
          ? {type: 'book', book: {...item.book, ...patch}}
          : item
      )),
    ),
  );
  updateRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
    (current) => updatePaginatedCache(
      current,
      current.items.map((book) => book.id === bookId ? {...book, ...patch} : book),
    ),
  );
  updateRouteDataCache<BookDetailPayload>(
    `book:${bookId}`,
    (current) => ({...current, book: {...current.book, ...patch}}),
  );

  if (shelfId) {
    updateRouteDataCache<ShelfCatalogPayload>(
      toShelfCatalogCacheKey(shelfId),
      (current) => ({
        ...current,
        books: {
          ...current.books,
          items: current.books.items.map((book) =>
            book.id === bookId ? {...book, ...patch} : book),
        },
      }),
    );
  }
}

function addFavoriteBook(book: LibraryBook) {
  updateRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
    (current) => {
      if (current.items.some((entry) => entry.id === book.id)) {
        return updatePaginatedCache(
          current,
          current.items.map((entry) => entry.id === book.id ? book : entry),
        );
      }

      const totalCount = current.page.totalCount + 1;
      const items = [book, ...current.items].slice(0, current.page.limit);

      return updatePaginatedCache(current, items, totalCount);
    },
  );
}

function removeFavoriteBook(bookId: string) {
  updateRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
    (current) => {
      const items = current.items.filter((book) => book.id !== bookId);

      if (items.length === current.items.length) {
        return current;
      }

      return updatePaginatedCache(
        current,
        items,
        Math.max(0, current.page.totalCount - 1),
      );
    },
  );
}

function updatePaginatedCache<T>(
  current: PaginatedRouteCache<T>,
  items: T[],
  totalCount = current.page.totalCount,
): PaginatedRouteCache<T> {
  return {
    items,
    page: {
      ...current.page,
      hasMore: totalCount > current.page.offset + items.length,
      items,
      totalCount,
    },
  };
}

function isBookMutationCacheKey(
  key: string,
  bookId: string,
  shelfId: string | null,
) {
  return (
    key === catalogRouteCacheKeys.home
    || key === catalogRouteCacheKeys.library
    || key === catalogRouteCacheKeys.favorite
    || key === `book:${bookId}`
    || (shelfId !== null && key === toShelfCatalogCacheKey(shelfId))
  );
}
