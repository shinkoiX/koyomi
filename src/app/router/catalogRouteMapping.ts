import {
  findShelfById,
  getShelfBookCount,
} from '@/features/library/models/catalogSelectors';
import {selectShelfCover} from '@/features/library/models/coverPresentation';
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
    selectShelfCover(catalog.shelfBooksByShelfId[shelf.id] ?? []),
  );
}
