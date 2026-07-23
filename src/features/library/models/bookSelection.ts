import type {LibraryBook} from './bookTypes';

export type SelectedBooksById = ReadonlyMap<string, LibraryBook>;

export function selectBook(
  current: SelectedBooksById,
  book: LibraryBook,
): SelectedBooksById {
  const next = new Map(current);
  next.set(book.id, book);
  return next;
}

export function toggleBookSelection(
  current: SelectedBooksById,
  book: LibraryBook,
): SelectedBooksById {
  const next = new Map(current);

  if (next.has(book.id)) {
    next.delete(book.id);
  } else {
    next.set(book.id, book);
  }

  return next;
}

export function updateSelectedBooks(
  current: SelectedBooksById,
  update: (book: LibraryBook) => LibraryBook,
): SelectedBooksById {
  return new Map(
    [...current].map(([bookId, book]) => [bookId, update(book)]),
  );
}
