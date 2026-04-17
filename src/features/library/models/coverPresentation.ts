import type {BookBase} from './types';

export function selectBookListCover(book: Pick<BookBase, 'cover' | 'coverThumbnail'>) {
  const thumbnail = book.coverThumbnail?.trim();

  if (thumbnail) {
    return thumbnail;
  }

  return book.cover;
}

export function selectShelfCover(books: Array<Pick<BookBase, 'cover' | 'coverThumbnail'>>) {
  for (const book of books) {
    const cover = selectBookListCover(book).trim();

    if (cover) {
      return cover;
    }
  }

  return '';
}
