import {
  findShelfById,
  getShelfBookCount,
} from '@/features/library/models/catalogSelectors';
import {selectShelfPreviewCovers} from '@/features/library/models/coverPresentation';
import {toShelfCard} from '@/features/library/models/shelfPresentation';
import type {LibraryCatalog} from '@/features/library/models/types';

export function toCatalogShelfCard(catalog: LibraryCatalog, shelfId: string) {
  const shelf = findShelfById(catalog, shelfId);

  if (!shelf) {
    throw new Error(`Shelf not found for card mapping: ${shelfId}`);
  }

  return toShelfCard(
    shelf,
    getShelfBookCount(catalog, shelf.id),
    selectShelfPreviewCovers({
      books: catalog.shelfBooksByShelfId[shelf.id] ?? [],
      collections: catalog.shelfCollectionsByShelfId[shelf.id] ?? [],
      standaloneBooks: catalog.shelfStandaloneBooksByShelfId[shelf.id] ?? [],
    }),
  );
}
