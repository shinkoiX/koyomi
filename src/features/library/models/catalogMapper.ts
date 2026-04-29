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

function mapShelfDto(shelf: ShelfDto): Shelf {
  return shelf;
}
