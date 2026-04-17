import type {LibraryBook, Shelf, ShelfCard} from './types';

export function toShelfCard(shelf: Shelf, count: number, cover = ''): ShelfCard {
  return {
    id: shelf.id,
    name: shelf.name,
    bookType: shelf.bookType,
    cover,
    count,
  };
}

export function selectShelfCover(books: LibraryBook[]) {
  return books.find((book) => Boolean(book.cover?.trim()))?.cover ?? '';
}
