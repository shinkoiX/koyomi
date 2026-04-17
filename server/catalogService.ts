import path from 'node:path';

import {listBookFilesByShelfId, listCatalogBooks, listRecentCatalogBooks, toCatalogLibraryBookRecord} from './bookRepository.js';
import {resolveStoredShelfPath} from './pathUtils.js';
import {getShelfById, listShelves} from './shelfRepository.js';
import {compareNaturalText} from './sortUtils.js';
import type {
  BookFileRecord,
  BookFileSourceType,
  CatalogBookRecord,
  CatalogLibraryBookRecord,
  LibraryCatalogPayload,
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

  for (const book of books) {
    shelfBooksByShelfId[book.shelfId]?.push(toCatalogLibraryBookRecord(book));
  }

  for (const shelf of shelves) {
    const collectionView = buildShelfCollectionView(
      shelf,
      books.filter((book) => book.shelfId === shelf.id),
    );

    shelfCollectionsByShelfId[shelf.id] = collectionView.collections.map(stripCollectionBooks);
    shelfStandaloneBooksByShelfId[shelf.id] = collectionView.standaloneBooks;
  }

  return {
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
  );

  return collectionView.collectionById.get(collectionId) ?? null;
}

function buildShelfCollectionView(shelf: ShelfRecord, books: CatalogBookRecord[]) {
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
        existingCollection.books.push(toCatalogLibraryBookRecord(book));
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
      books: [toCatalogLibraryBookRecord(book)],
      cover: book.coverThumbnail || book.cover,
    });
  }

  const standaloneBooks = books
    .filter((book) => standaloneBookIds.has(book.id))
    .map((book) => toCatalogLibraryBookRecord(book))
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
