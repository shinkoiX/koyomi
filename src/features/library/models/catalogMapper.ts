import type {LibraryCatalog, LibraryCatalogPayload, Shelf, ShelfDto} from './types';

export function mapLibraryCatalogPayload(payload: LibraryCatalogPayload): LibraryCatalog {
  return {
    currentlyReading: payload.currentlyReading,
    favoriteBooksByShelfId: payload.favoriteBooksByShelfId,
    recentlyReading: payload.recentlyReading,
    recentlyAdded: payload.recentlyAdded,
    shelfBooksByShelfId: payload.shelfBooksByShelfId,
    shelfCollectionsByShelfId: payload.shelfCollectionsByShelfId,
    shelfStandaloneBooksByShelfId: payload.shelfStandaloneBooksByShelfId,
    shelves: payload.shelves.map(mapShelfDto),
  };
}

export function mapShelfDto(shelf: ShelfDto): Shelf {
  return {
    bookType: shelf.bookType,
    createdAt: shelf.createdAt,
    id: shelf.id,
    name: shelf.name,
    updatedAt: shelf.updatedAt,
    uploadsPath: shelf.uploadsPath,
    watchedPath: shelf.watchedPath,
  };
}
