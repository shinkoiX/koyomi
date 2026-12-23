import {compareVolumeTitles} from '../books/volumeLabels.js';
import {listCatalogBooks, listRecentCatalogBooks} from '../books/catalogBookRepository.js';
import {listFavoriteBooksByShelfId} from '../library/favoriteBookRepository.js';
import {listCurrentReadingProgress} from '../library/readingProgressQueryService.js';
import {listShelves} from '../library/shelfRepository.js';
import type {
  CatalogLibraryBookRecord,
  LibraryCatalogItem,
  LibraryCatalogPayload,
  PaginatedCatalogPayload,
} from '../types.js';
import {compareCatalogLabels, paginateCatalogItems} from './catalogPagination.js';
import {
  getCurrentlyReadingBook,
  getRecentlyReadingBooks,
  toProgressAwareBookRecord,
} from './catalogReadingBooks.js';
import {buildShelfCollectionView, stripCollectionBooks} from './shelfCollections.js';
import {listShelfCards} from './shelfCatalogService.js';

export function getLibraryCatalogPage(
  offset: number,
  limit: number,
): PaginatedCatalogPayload<LibraryCatalogItem> {
  const catalog = getLibraryCatalog();
  const items: LibraryCatalogItem[] = [
    ...Object.entries(catalog.shelfCollectionsByShelfId).flatMap(([shelfId, collections]) =>
      collections.map((collection) => ({
        collection: {...collection, shelfId},
        type: 'collection' as const,
      })),
    ).sort((left, right) => compareCatalogLabels(left.collection.sourceType, right.collection.sourceType)
      || compareCatalogLabels(left.collection.name, right.collection.name)),
    ...Object.values(catalog.shelfStandaloneBooksByShelfId).flat().map((book) => ({
      book,
      type: 'book' as const,
    })),
  ];

  return paginateCatalogItems(items, offset, limit);
}

export function getFavoriteCatalogPage(
  offset: number,
  limit: number,
): PaginatedCatalogPayload<CatalogLibraryBookRecord> {
  const favoriteBooks = Object.values(getFavoriteBooksByShelfIdRecord(listShelves())).flat()
    .sort(compareVolumeTitles);

  return paginateCatalogItems(favoriteBooks, offset, limit);
}

export function getLibraryCatalog(): LibraryCatalogPayload {
  const shelves = listShelves();
  const books = listCatalogBooks();
  const shelfBooksByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfBooksByShelfId'];
  const shelfCollectionsByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfCollectionsByShelfId'];
  const shelfCollectionBookIdsByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, {}]),
  ) as LibraryCatalogPayload['shelfCollectionBookIdsByShelfId'];
  const shelfStandaloneBooksByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfStandaloneBooksByShelfId'];
  const recentProgress = listCurrentReadingProgress(20);
  const progressByBookId = new Map(recentProgress.map((progress) => [progress.bookId, progress]));
  const favoriteBooksByShelfId = listFavoriteBooksByShelfId();

  for (const book of books) {
    shelfBooksByShelfId[book.shelfId]?.push(
      toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null),
    );
  }

  for (const shelf of shelves) {
    const collectionView = buildShelfCollectionView(
      shelf,
      books.filter((book) => book.shelfId === shelf.id),
      progressByBookId,
    );

    shelfCollectionsByShelfId[shelf.id] = collectionView.collections.map(stripCollectionBooks);
    shelfCollectionBookIdsByShelfId[shelf.id] = Object.fromEntries(
      collectionView.collections.map((collection) => [
        collection.id,
        collection.books.map((book) => book.id),
      ]),
    );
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
      ...(book.volume && {volume: book.volume}),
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
    shelfCollectionBookIdsByShelfId,
    shelfCollectionsByShelfId,
    shelfBooksByShelfId,
    shelfStandaloneBooksByShelfId,
    shelves,
    shelfCards: listShelfCards(),
  };
}

function getFavoriteBooksByShelfIdRecord(
  shelves: ReturnType<typeof listShelves>,
  favoriteBooksByShelfId = listFavoriteBooksByShelfId(),
) {
  return Object.fromEntries(
    shelves.map((shelf) => [shelf.id, favoriteBooksByShelfId.get(shelf.id) ?? []]),
  ) as LibraryCatalogPayload['favoriteBooksByShelfId'];
}
