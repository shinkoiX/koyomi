import type {Shelf, ShelfCard} from './types';

export function toShelfCard(shelf: Shelf, count: number, covers: string[] = []): ShelfCard {
  return {
    id: shelf.id,
    name: shelf.name,
    bookType: shelf.bookType,
    cover: covers[0] ?? '',
    covers,
    count,
    hasCoverRotation: covers.length > 4,
  };
}
