import type {BookBase, ShelfCollectionSummary} from './types';

type CoverSourceBook = Pick<BookBase, 'cover' | 'coverThumbnail'>;

interface ShelfCoverSelectionInput {
  books: CoverSourceBook[];
  collections: ShelfCollectionSummary[];
  standaloneBooks: CoverSourceBook[];
}

const maxShelfCoverPreviewCount = 4;

export function selectBookListCover(book: CoverSourceBook) {
  const thumbnail = book.coverThumbnail?.trim();

  if (thumbnail) {
    return thumbnail;
  }

  return book.cover;
}

export function selectShelfCover(books: CoverSourceBook[]) {
  return selectShelfCovers(books)[0] ?? '';
}

export function selectShelfCovers(books: CoverSourceBook[]) {
  const covers: string[] = [];

  for (const book of books) {
    addPreviewCover(covers, selectBookListCover(book));

    if (isShelfCoverPreviewFilled(covers)) {
      break;
    }
  }

  return covers;
}

export function selectShelfPreviewCovers({
  books,
  collections,
  standaloneBooks,
}: ShelfCoverSelectionInput) {
  const covers: string[] = [];

  for (const collection of collections) {
    addPreviewCover(covers, selectCollectionCover(collection));

    if (isShelfCoverPreviewFilled(covers)) {
      return covers;
    }
  }

  for (const book of standaloneBooks) {
    addPreviewCover(covers, selectBookListCover(book));

    if (isShelfCoverPreviewFilled(covers)) {
      return covers;
    }
  }

  for (const book of books) {
    addPreviewCover(covers, selectBookListCover(book));

    if (isShelfCoverPreviewFilled(covers)) {
      return covers;
    }
  }

  return covers;
}

function selectCollectionCover(collection: ShelfCollectionSummary) {
  return collection.covers[0] ?? collection.cover;
}

function addPreviewCover(covers: string[], cover: string) {
  const normalizedCover = cover.trim();

  if (normalizedCover && !covers.includes(normalizedCover)) {
    covers.push(normalizedCover);
  }
}

function isShelfCoverPreviewFilled(covers: string[]) {
  return covers.length === maxShelfCoverPreviewCount;
}
