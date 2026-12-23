import path from 'node:path';

import {mangaCollectionId} from '../../shared/library/bookNavigation.js';
import {getCoverThumbnailAssetPaths} from '../epub/coverAssetProcessor.js';
import {getSortedActiveVolumeFiles} from '../manga/mangaVolumeService.js';
import {listBookFilesByShelfId} from '../books/bookFileRepository.js';
import {describeMangaBookFile} from '../manga/mangaBookGrouping.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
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
  const volumesByBook = new Map<string, BookFileRecord[]>();
  if (shelf.bookType === 'Manga') {
    for (const file of activeBookFiles) {
      const volumes = volumesByBook.get(file.bookId) ?? [];
      volumes.push(file);
      volumesByBook.set(file.bookId, volumes);
    }
  }

  for (const bookFile of activeBookFiles) {
    const book = booksById.get(bookFile.bookId);

    if (!book) {
      continue;
    }

    const volumes = volumesByBook.get(book.id);
    if (volumes && volumes.length > 1) {
      const id = mangaCollectionId(book.id);
      if (!collections.has(id)) {
        const covers = getSortedActiveVolumeFiles(volumes).map((file) => getCoverThumbnailAssetPaths(file).publicPath);
        collections.set(id, {
          id,
          name: book.title,
          sourceType: bookFile.sourceType,
          bookCount: volumes.length,
          bookIds: new Set([book.id]),
          books: [toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null)],
          cover: covers[0],
          covers: [...new Set(covers)],
        });
      }
      continue;
    }

    const collectionDescriptor = describeCollectionMembership(shelf, bookFile);

    if (!collectionDescriptor) {
      standaloneBookIds.add(book.id);
      continue;
    }

    const existingCollection = collections.get(collectionDescriptor.id);

    if (existingCollection) {
      addBookToCollection(existingCollection, book, progressByBookId);
      continue;
    }

    collections.set(collectionDescriptor.id, {
      ...collectionDescriptor,
      bookCount: 1,
      bookIds: new Set([book.id]),
      books: [toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null)],
      cover: book.coverThumbnail || book.cover,
      covers: [book.coverThumbnail || book.cover].filter(Boolean),
    });
  }

  const standaloneBooks = books
    .filter((book) => standaloneBookIds.has(book.id))
    .map((book) => toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null))
    .sort((left, right) => compareNaturalText(left.title, right.title));
  const collectionList = [...collections.values()]
    .sort(compareCollections)
    .map((collection) => ({
      id: collection.id,
      name: collection.name,
      sourceType: collection.sourceType,
      bookCount: collection.bookCount,
      books: collection.books,
      cover: collection.cover,
      covers: collection.covers,
    }));

  return {
    totalBookCount: shelf.bookType === 'Manga' ? activeBookFiles.length : books.length,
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
    collection.books.sort((left, right) => compareNaturalText(left.title, right.title));
    collection.bookCount += 1;
  }

  if (!collection.cover) {
    collection.cover = book.coverThumbnail || book.cover;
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
): {id: string; name: string; sourceType: BookFileSourceType} | null {
  const rootPath = getSourceRootPath(shelf, bookFile.sourceType);

  if (!rootPath) {
    return null;
  }

  const absoluteFilePath = resolveStoredShelfPath(bookFile.storedPath);

  if (shelf.bookType === 'Manga') {
    const mangaDescriptor = describeMangaBookFile({
      absolutePath: absoluteFilePath,
      rootPath,
      sourceType: bookFile.sourceType,
    });

    if (!mangaDescriptor?.collectionName) {
      return null;
    }

    return {
      id: buildCollectionId(bookFile.sourceType, mangaDescriptor.collectionName),
      name: mangaDescriptor.collectionName,
      sourceType: bookFile.sourceType,
    };
  }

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

interface CollectionAccumulator extends ShelfCollectionDetailRecord {
  bookIds: Set<string>;
}
