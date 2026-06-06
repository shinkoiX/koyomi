import {
  listCatalogBooks,
  listRecentCatalogBooks,
} from './books/catalogBookRepository.js';
import {getCurrentlyReadingBook, getRecentlyReadingBooks, toProgressAwareBookRecord} from './catalog/catalogReadingBooks.js';
import {buildShelfCollectionView, selectRandomCovers, stripCollectionBooks} from './catalog/shelfCollections.js';
import {listFavoriteBooksByShelfId} from './library/favoriteBookRepository.js';
import {listRecentReadingProgress} from './library/readingProgressRepository.js';
import {getShelfById, listShelves} from './library/shelfRepository.js';
import type {
  LibraryCatalogPayload,
  ShelfCollectionDetailRecord,
} from './types.js';

const shelfCoverBatchMaxCount = 24;
const collectionCoverBatchMaxCount = 6;
const collectionDetailCoverPreviewCount = 2;

export function getLibraryCatalog(): LibraryCatalogPayload {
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
    favoriteBooksByShelfId: Object.fromEntries(
      shelves.map((shelf) => [shelf.id, favoriteBooksByShelfId.get(shelf.id) ?? []]),
    ),
    recentlyReading: getRecentlyReadingBooks(recentProgress, 5),
    recentlyAdded: listRecentCatalogBooks(8).map((book) => ({
      id: book.id,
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
