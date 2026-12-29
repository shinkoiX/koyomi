import path from 'node:path';

import {compareVolumeTitles} from '../books/volumeLabels.js';
import {listBookFilesByShelfId} from '../books/bookFileRepository.js';
import {resolveRelativeStoredPath} from '../pathUtils.js';
import {compareNaturalText} from '../sortUtils.js';
import type {
  BookFileRecord,
  BookFileSourceType,
  CatalogBookRecord,
  ReadingProgressRecord,
  ShelfCollectionDetailRecord,
  ShelfCollectionSummaryRecord,
  ShelfRecord,
} from '../types.js';
import {toProgressAwareBookRecord} from './catalogReadingBooks.js';

const initialCollectionCoverPreviewCount = 2;

export function buildShelfCollectionView(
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
      existingCollection.hasNestedSubfolder ||= collectionDescriptor.hasNestedSubfolder;
      addBookToCollection(existingCollection, book, progressByBookId);
      continue;
    }

    collections.set(collectionDescriptor.id, {
      id: collectionDescriptor.id,
      name: collectionDescriptor.name,
      sourceType: collectionDescriptor.sourceType,
      hasNestedSubfolder: collectionDescriptor.hasNestedSubfolder,
      bookCount: 1,
      bookIds: new Set([book.id]),
      books: [toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null)],
      cover: book.coverThumbnail || book.cover,
      covers: [book.coverThumbnail || book.cover].filter(Boolean),
    });
  }

  // Single-volume manga in its own direct folder opens directly instead of a one-item series card.
  if (shelf.bookType === 'Manga') {
    for (const [collectionId, collection] of [...collections.entries()]) {
      if (collection.bookCount === 1 && !collection.hasNestedSubfolder) {
        const [onlyBookId] = collection.bookIds;
        if (onlyBookId) {
          standaloneBookIds.add(onlyBookId);
        }
        collections.delete(collectionId);
      }
    }
  }

  const standaloneBooks = books
    .filter((book) => standaloneBookIds.has(book.id))
    .map((book) => toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null))
    .sort(compareVolumeTitles);
  const collectionList = [...collections.values()]
    .sort(compareCollections)
    .map((collection) => {
      collection.books.sort(compareVolumeTitles);
      const primaryBook = collection.books[0];
      const cover = primaryBook?.coverThumbnail || primaryBook?.cover || collection.cover;

      return {
        id: collection.id,
        name: collection.name,
        sourceType: collection.sourceType,
        bookCount: collection.bookCount,
        books: collection.books,
        cover,
        covers: collection.covers,
      };
    });

  return {
    totalBookCount: books.length,
    collectionById: new Map(collectionList.map((collection) => [collection.id, collection])),
    collections: collectionList,
    standaloneBooks,
  };
}

export function stripCollectionBooks(collection: ShelfCollectionDetailRecord): ShelfCollectionSummaryRecord {
  return {
    id: collection.id,
    name: collection.name,
    sourceType: collection.sourceType,
    bookCount: collection.bookCount,
    cover: collection.cover,
    covers: selectRandomCovers(collection.covers, initialCollectionCoverPreviewCount),
  };
}

function addBookToCollection(
  collection: CollectionAccumulator,
  book: CatalogBookRecord,
  progressByBookId: Map<string, ReadingProgressRecord>,
) {
  if (!collection.bookIds.has(book.id)) {
    collection.bookIds.add(book.id);
    collection.books.push(toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null));
    collection.bookCount += 1;
  }

  addCollectionCover(collection, book.coverThumbnail || book.cover);
}

function addCollectionCover(collection: CollectionAccumulator, cover: string) {
  const normalizedCover = cover.trim();

  if (
    normalizedCover
    && !collection.covers.includes(normalizedCover)
  ) {
    collection.covers.push(normalizedCover);
  }
}

export function selectRandomCovers<T>(items: T[], count: number) {
  const randomizedCovers = [...items];

  for (let index = randomizedCovers.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(Math.random() * (index + 1));
    [randomizedCovers[index], randomizedCovers[targetIndex]] = [randomizedCovers[targetIndex], randomizedCovers[index]];
  }

  return randomizedCovers.slice(0, count);
}

function compareCollections(left: CollectionAccumulator, right: CollectionAccumulator) {
  if (left.sourceType !== right.sourceType) {
    return compareNaturalText(left.sourceType, right.sourceType);
  }

  return compareNaturalText(left.name, right.name);
}

function describeCollectionMembership(
  shelf: ShelfRecord,
  bookFile: BookFileRecord,
): {hasNestedSubfolder: boolean; id: string; name: string; sourceType: BookFileSourceType} | null {
  const rootStoredPath = getSourceRootPath(shelf, bookFile.sourceType);

  if (!rootStoredPath) {
    return null;
  }

  const relativePath = resolveRelativeStoredPath(rootStoredPath, bookFile.storedPath);

  if (!relativePath) {
    return null;
  }

  const segments = relativePath.split(path.sep).filter(Boolean);

  if (segments.length < 2) {
    return null;
  }

  return {
    hasNestedSubfolder: segments.length >= 3,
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
    return shelf.uploadsPath;
  }

  return shelf.watchedPath || null;
}

interface CollectionAccumulator extends ShelfCollectionDetailRecord {
  bookIds: Set<string>;
  hasNestedSubfolder: boolean;
}
