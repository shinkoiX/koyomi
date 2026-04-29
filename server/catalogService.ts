import path from 'node:path';

import {
  formatRelativeTime,
  getCatalogBookById,
  listBookFilesByShelfId,
  listCatalogBooks,
  listRecentCatalogBooks,
  toCatalogLibraryBookRecord,
} from './bookRepository.js';
import {listFavoriteBooksByShelfId} from './favoriteBookRepository.js';
import {resolveStoredShelfPath} from './pathUtils.js';
import {listRecentReadingProgress} from './readingProgressRepository.js';
import {getShelfById, listShelves} from './shelfRepository.js';
import {compareNaturalText} from './sortUtils.js';
import type {
  BookFileRecord,
  BookFileSourceType,
  CatalogBookRecord,
  CatalogLibraryBookRecord,
  LibraryCatalogPayload,
  ReadingBookRecord,
  ReadingProgressRecord,
  ShelfCollectionDetailRecord,
  ShelfCollectionSummaryRecord,
  ShelfRecord,
} from './types.js';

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
      subjects: book.subjects,
      added: book.added,
    })),
    shelfCollectionsByShelfId,
    shelfBooksByShelfId,
    shelfStandaloneBooksByShelfId,
    shelves,
  };
}

function getCurrentlyReadingBook(progressRecords: ReadingProgressRecord[]): ReadingBookRecord | null {
  return getRecentlyReadingBooks(progressRecords, 1)[0] ?? null;
}

function getRecentlyReadingBooks(progressRecords: ReadingProgressRecord[], limit: number): ReadingBookRecord[] {
  const readingBooks: ReadingBookRecord[] = [];

  for (const progress of progressRecords) {
    const book = getCatalogBookById(progress.bookId);

    if (!book) {
      continue;
    }

    readingBooks.push(toReadingBookRecord(book, progress));

    if (readingBooks.length >= limit) {
      break;
    }
  }

  return readingBooks;
}

function toProgressAwareBookRecord(book: CatalogBookRecord, progress: ReadingProgressRecord | null): CatalogLibraryBookRecord {
  return progress ? toReadingBookRecord(book, progress) : toCatalogLibraryBookRecord(book);
}

function toReadingBookRecord(book: CatalogBookRecord, progress: ReadingProgressRecord): ReadingBookRecord {
  const roundedProgress = Math.min(Math.max(Math.round(progress.bookProgress * 100), 1), 100);

  return {
    ...toCatalogLibraryBookRecord(book),
    chapter: progress.chapterTitle || progress.chapterId,
    lastRead: formatRelativeTime(progress.updatedAt),
    lastReadChapterId: progress.chapterId,
    lastReadParagraphIndex: progress.paragraphIndex,
    lastReadParagraphOffsetPx: progress.paragraphOffsetPx,
    progress: roundedProgress,
  };
}

export function getShelfCollectionDetail(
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

function buildShelfCollectionView(
  shelf: ShelfRecord,
  books: CatalogBookRecord[],
  progressByBookId: Map<string, ReadingProgressRecord>,
) {
  const activeBookFiles = listBookFilesByShelfId(shelf.id).filter((bookFile) => !bookFile.isMissing);
  const booksById = new Map(books.map((book) => [book.id, book]));
  const collections = new Map<string, CollectionAccumulator>();
  const standaloneBookIds = new Set<string>();

  for (const bookFile of activeBookFiles) {
    const book = booksById.get(bookFile.bookId);

    if (!book) {
      continue;
    }

    const collectionDescriptor = describeCollectionMembership(shelf, bookFile);

    if (!collectionDescriptor) {
      standaloneBookIds.add(book.id);
      continue;
    }

    const existingCollection = collections.get(collectionDescriptor.id);

    if (existingCollection) {
      if (!existingCollection.bookIds.has(book.id)) {
        existingCollection.bookIds.add(book.id);
        existingCollection.books.push(toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null));
        existingCollection.books.sort((left, right) => compareNaturalText(left.title, right.title));
        existingCollection.bookCount += 1;
      }

      if (!existingCollection.cover) {
        existingCollection.cover = book.coverThumbnail || book.cover;
      }

      continue;
    }

    collections.set(collectionDescriptor.id, {
      ...collectionDescriptor,
      bookCount: 1,
      bookIds: new Set([book.id]),
      books: [toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null)],
      cover: book.coverThumbnail || book.cover,
    });
  }

  const standaloneBooks = books
    .filter((book) => standaloneBookIds.has(book.id))
    .map((book) => toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null))
    .sort((left, right) => compareNaturalText(left.title, right.title));
  const collectionList = [...collections.values()]
    .sort((left, right) => {
      if (left.sourceType !== right.sourceType) {
        return compareNaturalText(left.sourceType, right.sourceType);
      }

      return compareNaturalText(left.name, right.name);
    })
    .map((collection) => ({
      id: collection.id,
      name: collection.name,
      sourceType: collection.sourceType,
      bookCount: collection.bookCount,
      books: collection.books,
      cover: collection.cover,
    }));

  return {
    collectionById: new Map(collectionList.map((collection) => [collection.id, collection])),
    collections: collectionList,
    standaloneBooks,
  };
}

function describeCollectionMembership(
  shelf: ShelfRecord,
  bookFile: BookFileRecord,
): {id: string; name: string; sourceType: BookFileSourceType} | null {
  const rootPath = getSourceRootPath(shelf, bookFile.sourceType);

  if (!rootPath) {
    return null;
  }

  const absoluteFilePath = resolveStoredShelfPath(bookFile.storedPath);
  const relativePath = path.relative(rootPath, absoluteFilePath);

  if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    return null;
  }

  const segments = relativePath.split(path.sep).filter(Boolean);

  if (segments.length < 2) {
    return null;
  }

  return {
    id: buildCollectionId(bookFile.sourceType, segments[0]),
    name: segments[0],
    sourceType: bookFile.sourceType,
  };
}

function buildCollectionId(sourceType: BookFileSourceType, name: string) {
  return `${sourceType}:${encodeURIComponent(name)}`;
}

function getSourceRootPath(shelf: ShelfRecord, sourceType: BookFileSourceType) {
  if (sourceType === 'upload') {
    return resolveStoredShelfPath(shelf.uploadsPath);
  }

  if (!shelf.watchedPath) {
    return null;
  }

  return resolveStoredShelfPath(shelf.watchedPath);
}

function stripCollectionBooks(collection: ShelfCollectionDetailRecord): ShelfCollectionSummaryRecord {
  return {
    id: collection.id,
    name: collection.name,
    sourceType: collection.sourceType,
    bookCount: collection.bookCount,
    cover: collection.cover,
  };
}

interface CollectionAccumulator extends ShelfCollectionDetailRecord {
  bookIds: Set<string>;
}
