import type {Shelf, ShelfCard} from './types';

export function toShelfCard(shelf: Shelf, count: number): ShelfCard {
  return {
    id: shelf.id,
    name: shelf.name,
    bookType: shelf.bookType,
    cover: `https://picsum.photos/seed/${shelf.id}-${shelf.bookType.toLowerCase()}/400/600`,
    count,
  };
}
