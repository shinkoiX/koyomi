import {listCatalogBooks} from '../books/catalogBookRepository.js';
import {listCurrentReadingProgress} from '../library/readingProgressQueryService.js';
import {getShelfById, listShelves} from '../library/shelfRepository.js';
import type {ShelfCardRecord, ShelfCatalogPayload, ShelfCollectionDetailRecord} from '../types.js';
import {paginateCatalogItems} from './catalogPagination.js';
import {selectBalancedShelfCovers} from './shelfCoverSelection.js';
import {buildShelfCollectionView, selectRandomCovers, stripCollectionBooks} from './shelfCollections.js';

const shelfCoverBatchMaxCount = 24;
const collectionCoverBatchMaxCount = 6;
const collectionDetailCoverPreviewCount = 2;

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
  const collectionView = buildShelfCollectionView(shelf, books, getRecentProgressByBookId());

  return {
    books: paginateCatalogItems(collectionView.standaloneBooks, offset, limit),
    collections: collectionView.collections.map(stripCollectionBooks),
    shelf,
    totalBookCount: collectionView.totalBookCount,
  };
}

export function getSettingsShelfCards() {
  return listShelfCards().map((card) => {
    const shelf = getShelfById(card.id);

    if (!shelf) {
      throw new Error(`Shelf not found for settings card: ${card.id}`);
    }

    return {...card, uploadsPath: shelf.uploadsPath, watchedPath: shelf.watchedPath};
  });
}

export function listShelfCards(): ShelfCardRecord[] {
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
      count: collectionView.totalBookCount,
    };
  });
}

export function getShelfCollectionDetail(
  shelfId: string,
  collectionId: string,
): ShelfCollectionDetailRecord | null {
  const collection = getFullShelfCollectionDetail(shelfId, collectionId);

  return collection
    ? {...collection, covers: selectRandomCovers(collection.covers, collectionDetailCoverPreviewCount)}
    : null;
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

  return collection
    ? {covers: selectRandomCovers(collection.covers, Math.min(count, collectionCoverBatchMaxCount))}
    : null;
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

function getRecentProgressByBookId() {
  const recentProgress = listCurrentReadingProgress(20);

  return new Map(recentProgress.map((progress) => [progress.bookId, progress]));
}
