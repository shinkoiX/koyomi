import {
  getCatalogBookById,
  listCatalogBooks,
  listRecentCatalogBooks,
} from './books/catalogBookRepository.js';
import {getCurrentlyReadingBook, getRecentlyReadingBooks, toProgressAwareBookRecord} from './catalog/catalogReadingBooks.js';
import {buildShelfCollectionView, selectRandomCovers, stripCollectionBooks} from './catalog/shelfCollections.js';
import {listFavoriteBooksByShelfId} from './library/favoriteBookRepository.js';
import {listRecentReadingProgress} from './library/readingProgressRepository.js';
import {getShelfById, listShelves} from './library/shelfRepository.js';
import type {
  BookDetailPayload,
  CatalogLibraryBookRecord,
  HomeCatalogPayload,
  LibraryCatalogPayload,
  LibraryCatalogItem,
  PaginatedCatalogPayload,
  ShelfCardRecord,
  ShelfCatalogPayload,
  ShelfCollectionDetailRecord,
} from './types.js';

const shelfCoverBatchMaxCount = 24;
const collectionCoverBatchMaxCount = 6;
const collectionDetailCoverPreviewCount = 2;

export function getHomeCatalog(): HomeCatalogPayload {
  const recentProgress = listRecentReadingProgress(20);

  return {
    currentlyReading: getCurrentlyReadingBook(recentProgress),
    recentlyReading: getRecentlyReadingBooks(recentProgress, 5),
    recentlyAdded: listRecentCatalogBooks(8),
    shelves: listShelfCards(),
  };
}

export function getCurrentReadingBook() {
  return getCurrentlyReadingBook(listRecentReadingProgress(20));
}

export function getLibraryCatalogPage(offset: number, limit: number): PaginatedCatalogPayload<LibraryCatalogItem> {
  const catalog = buildCatalogView();
  const items: LibraryCatalogItem[] = [
    ...Object.entries(catalog.shelfCollectionsByShelfId).flatMap(([shelfId, collections]) =>
      collections.map((collection) => ({
        collection: {
          ...collection,
          shelfId,
        },
        type: 'collection' as const,
      })),
    ).sort((left, right) => compareCatalogItemLabels(left.collection.sourceType, right.collection.sourceType)
      || compareCatalogItemLabels(left.collection.name, right.collection.name)),
    ...Object.values(catalog.shelfStandaloneBooksByShelfId).flat().map((book) => ({
      book,
      type: 'book' as const,
    })),
  ];

  return paginateItems(items, offset, limit);
}

export function getFavoriteCatalogPage(
  offset: number,
  limit: number,
): PaginatedCatalogPayload<CatalogLibraryBookRecord> {
  const favoriteBooks = Object.values(getFavoriteBooksByShelfIdRecord(listShelves())).flat()
    .sort((left, right) => compareCatalogItemLabels(left.title, right.title));

  return paginateItems(favoriteBooks, offset, limit);
}

export function getShelfCatalogPage(
  shelfId: string,
  offset: number,
  limit: number,
): ShelfCatalogPayload | null {
  const shelf = getShelfById(shelfId);

  if (!shelf) {
    return null;
  }

  const books = listCatalogBooks().filter((book) => book.shelfId === shelf.id);
  const progressByBookId = getRecentProgressByBookId();
  const collectionView = buildShelfCollectionView(shelf, books, progressByBookId);

  return {
    books: paginateItems(collectionView.standaloneBooks, offset, limit),
    collections: collectionView.collections.map(stripCollectionBooks),
    shelf,
    totalBookCount: books.length,
  };
}

export function getSettingsShelfCards() {
  return listShelfCards().map((card) => {
    const shelf = getShelfById(card.id);

    if (!shelf) {
      throw new Error(`Shelf not found for settings card: ${card.id}`);
    }

    return {
      ...card,
      uploadsPath: shelf.uploadsPath,
      watchedPath: shelf.watchedPath,
    };
  });
}

export function getBookDetail(bookId: string): BookDetailPayload | null {
  const book = getCatalogBookById(bookId);

  if (!book) {
    return null;
  }

  const progress = getRecentProgressByBookId().get(book.id) ?? null;
  const favoriteBooks = Object.values(getFavoriteBooksByShelfIdRecord(listShelves())).flat();

  return {
    book: toProgressAwareBookRecord(book, progress),
    isFavorite: favoriteBooks.some((favoriteBook) => favoriteBook.id === book.id),
  };
}

export function getLibraryCatalog(): LibraryCatalogPayload {
  return buildCatalogView();
}

function buildCatalogView(): LibraryCatalogPayload {
  const shelves = listShelves();
  const books = listCatalogBooks();
  const shelfBooksByShelfId = Object.fromEntries(shelves.map((shelf) => [shelf.id, []])) as LibraryCatalogPayload['shelfBooksByShelfId'];
  const shelfCollectionsByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfCollectionsByShelfId'];
  const shelfStandaloneBooksByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfStandaloneBooksByShelfId'];
  const recentProgress = listRecentReadingProgress(20);
  const progressByBookId = new Map(recentProgress.map((progress) => [progress.bookId, progress]));
  const favoriteBooksByShelfId = listFavoriteBooksByShelfId();

  for (const book of books) {
    shelfBooksByShelfId[book.shelfId]?.push(toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null));
  }

  for (const shelf of shelves) {
    const collectionView = buildShelfCollectionView(
      shelf,
      books.filter((book) => book.shelfId === shelf.id),
      progressByBookId,
    );

    shelfCollectionsByShelfId[shelf.id] = collectionView.collections.map(stripCollectionBooks);
    shelfStandaloneBooksByShelfId[shelf.id] = collectionView.standaloneBooks;
  }

  return {
    currentlyReading: getCurrentlyReadingBook(recentProgress),
    favoriteBooksByShelfId: getFavoriteBooksByShelfIdRecord(shelves, favoriteBooksByShelfId),
    recentlyReading: getRecentlyReadingBooks(recentProgress, 5),
    recentlyAdded: listRecentCatalogBooks(8).map((book) => ({
      id: book.id,
      shelfId: book.shelfId,
      bookType: book.bookType,
      title: book.title,
      author: book.author,
      cover: book.cover,
      coverThumbnail: book.coverThumbnail,
      description: book.description,
      publisher: book.publisher,
      language: book.language,
      publishedAt: book.publishedAt,
      isbn: book.isbn,
      serialUrl: book.serialUrl,
      serialStartedAt: book.serialStartedAt,
      serialUpdatedAt: book.serialUpdatedAt,
      subjects: book.subjects,
      added: book.added,
    })),
    shelfCollectionsByShelfId,
    shelfBooksByShelfId,
    shelfStandaloneBooksByShelfId,
    shelves,
  };
}

function listShelfCards(): ShelfCardRecord[] {
  const shelves = listShelves();
  const books = listCatalogBooks();

  return shelves.map((shelf) => {
    const shelfBooks = books.filter((book) => book.shelfId === shelf.id);
    const collectionView = buildShelfCollectionView(shelf, shelfBooks, new Map());
    const covers = selectBalancedShelfCovers({
      books: shelfBooks,
      collections: collectionView.collections,
      count: 8,
      excludedCovers: [],
      standaloneBooks: collectionView.standaloneBooks,
    });

    return {
      id: shelf.id,
      name: shelf.name,
      bookType: shelf.bookType,
      cover: covers[0] ?? '',
      covers,
      count: shelfBooks.length,
    };
  });
}

function getFavoriteBooksByShelfIdRecord(
  shelves: ReturnType<typeof listShelves>,
  favoriteBooksByShelfId = listFavoriteBooksByShelfId(),
) {
  return Object.fromEntries(
    shelves.map((shelf) => [shelf.id, favoriteBooksByShelfId.get(shelf.id) ?? []]),
  ) as LibraryCatalogPayload['favoriteBooksByShelfId'];
}

function getRecentProgressByBookId() {
  const recentProgress = listRecentReadingProgress(20);

  return new Map(recentProgress.map((progress) => [progress.bookId, progress]));
}

function paginateItems<T>(items: T[], requestedOffset: number, requestedLimit: number): PaginatedCatalogPayload<T> {
  const offset = Math.max(0, Math.trunc(requestedOffset));
  const limit = Math.min(Math.max(Math.trunc(requestedLimit), 1), 100);
  const pageItems = items.slice(offset, offset + limit);

  return {
    hasMore: offset + pageItems.length < items.length,
    items: pageItems,
    limit,
    offset,
    totalCount: items.length,
  };
}

function compareCatalogItemLabels(left: string, right: string) {
  return left.localeCompare(right, undefined, {numeric: true, sensitivity: 'base'});
}

export function getShelfCollectionDetail(
  shelfId: string,
  collectionId: string,
): ShelfCollectionDetailRecord | null {
  const collection = getFullShelfCollectionDetail(shelfId, collectionId);

  if (!collection) {
    return null;
  }

  return {
    ...collection,
    covers: selectRandomCovers(collection.covers, collectionDetailCoverPreviewCount),
  };
}

function getFullShelfCollectionDetail(
  shelfId: string,
  collectionId: string,
): ShelfCollectionDetailRecord | null {
  const shelf = getShelfById(shelfId);

  if (!shelf) {
    return null;
  }

  const collectionView = buildShelfCollectionView(
    shelf,
    listCatalogBooks().filter((book) => book.shelfId === shelf.id),
    new Map(),
  );

  return collectionView.collectionById.get(collectionId) ?? null;
}

export function getShelfCoverPreviewBatch(
  shelfId: string,
  count: number,
  excludedCovers: string[] = [],
) {
  const shelf = getShelfById(shelfId);

  if (!shelf) {
    return null;
  }

  const shelfBooks = listCatalogBooks().filter((book) => book.shelfId === shelf.id);
  const collectionView = buildShelfCollectionView(shelf, shelfBooks, new Map());
  const covers = selectBalancedShelfCovers({
    books: shelfBooks,
    collections: collectionView.collections,
    count: Math.min(count, shelfCoverBatchMaxCount),
    excludedCovers,
    standaloneBooks: collectionView.standaloneBooks,
  });

  return {covers};
}

export function getShelfCollectionCoverPreviewBatch(
  shelfId: string,
  collectionId: string,
  count: number,
) {
  const collection = getFullShelfCollectionDetail(shelfId, collectionId);

  if (!collection) {
    return null;
  }

  return {covers: selectRandomCovers(collection.covers, Math.min(count, collectionCoverBatchMaxCount))};
}

function selectCatalogBookCover(book: {cover: string; coverThumbnail?: string}) {
  return book.coverThumbnail || book.cover;
}

function dedupeCovers(covers: string[]) {
  const uniqueCovers: string[] = [];

  for (const cover of covers) {
    const normalizedCover = cover.trim();

    if (normalizedCover && !uniqueCovers.includes(normalizedCover)) {
      uniqueCovers.push(normalizedCover);
    }
  }

  return uniqueCovers;
}

interface BalancedShelfCoverInput {
  books: Array<{cover: string; coverThumbnail?: string}>;
  collections: Array<{covers: string[]; id: string}>;
  count: number;
  excludedCovers: string[];
  standaloneBooks: Array<{cover: string; coverThumbnail?: string; id: string}>;
}

interface CoverBucket {
  covers: string[];
  id: string;
}

function selectBalancedShelfCovers({
  books,
  collections,
  count,
  excludedCovers,
  standaloneBooks,
}: BalancedShelfCoverInput) {
  const collectionBuckets = collections.map((collection) => ({
    covers: dedupeCovers(collection.covers),
    id: collection.id,
  }));
  const standaloneBuckets = standaloneBooks.map((book) => ({
    covers: dedupeCovers([selectCatalogBookCover(book)]),
    id: `standalone:${book.id}`,
  }));
  const primaryBuckets = collectionBuckets.length > 0 ? collectionBuckets : standaloneBuckets;
  const selectedCovers = selectBalancedCoversFromBuckets(primaryBuckets, count, excludedCovers);

  if (selectedCovers.length === count) {
    return selectedCovers;
  }

  const fallbackBuckets = collectionBuckets.length > 0 ? standaloneBuckets : [
    {
      covers: dedupeCovers(books.map(selectCatalogBookCover)),
      id: 'all-books',
    },
  ];

  return [
    ...selectedCovers,
    ...selectBalancedCoversFromBuckets(
      fallbackBuckets,
      count - selectedCovers.length,
      excludedCovers,
      selectedCovers,
    ),
  ];
}

function selectBalancedCoversFromBuckets(
  buckets: CoverBucket[],
  count: number,
  excludedCovers: string[],
  alreadySelectedCovers: string[] = [],
) {
  const selectedCovers = [...alreadySelectedCovers];
  const newlySelectedCovers: string[] = [];
  const shuffledBuckets = selectRandomCovers(buckets, buckets.length);

  addBalancedBucketCovers({
    buckets: shuffledBuckets,
    count,
    excludedCovers,
    newlySelectedCovers,
    selectedCovers,
  });

  if (newlySelectedCovers.length < count) {
    addBalancedBucketCovers({
      buckets: shuffledBuckets,
      count,
      excludedCovers: [],
      newlySelectedCovers,
      selectedCovers,
    });
  }

  return newlySelectedCovers;
}

function addBalancedBucketCovers({
  buckets,
  count,
  excludedCovers,
  newlySelectedCovers,
  selectedCovers,
}: {
  buckets: CoverBucket[];
  count: number;
  excludedCovers: string[];
  newlySelectedCovers: string[];
  selectedCovers: string[];
}) {
  while (newlySelectedCovers.length < count) {
    let addedCoverCount = 0;

    for (const bucket of buckets) {
      const candidateCovers = bucket.covers.filter((cover) =>
        !excludedCovers.includes(cover) && !selectedCovers.includes(cover),
      );
      const [cover] = selectRandomCovers(candidateCovers, 1);

      if (!cover) {
        continue;
      }

      selectedCovers.push(cover);
      newlySelectedCovers.push(cover);
      addedCoverCount += 1;

      if (newlySelectedCovers.length === count) {
        return;
      }
    }

    if (addedCoverCount === 0) {
      return;
    }
  }
}
