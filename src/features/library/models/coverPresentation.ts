import type {BookBase, ShelfCollectionSummary} from './types';

type CoverSourceBook = Pick<BookBase, 'cover' | 'coverThumbnail'>;

interface ShelfCoverSelectionInput {
  books: CoverSourceBook[];
  collections: ShelfCollectionSummary[];
  standaloneBooks: CoverSourceBook[];
}

const maxShelfCoverPreviewCount = 24;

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

  addCollectionCoverRound(covers, collections, 0);

  if (isShelfCoverPreviewFilled(covers)) {
    return covers;
  }

  for (const book of standaloneBooks) {
    addPreviewCover(covers, selectBookListCover(book));

    if (isShelfCoverPreviewFilled(covers)) {
      return covers;
    }
  }

  for (let coverIndex = 1; !isShelfCoverPreviewFilled(covers); coverIndex += 1) {
    const addedCoverCount = addCollectionCoverRound(covers, collections, coverIndex);

    if (addedCoverCount === 0) {
      break;
    }
  }

  if (isShelfCoverPreviewFilled(covers)) {
    return covers;
  }

  for (const book of books) {
    addPreviewCover(covers, selectBookListCover(book));

    if (isShelfCoverPreviewFilled(covers)) {
      return covers;
    }
  }

  return covers;
}

function addCollectionCoverRound(
  covers: string[],
  collections: ShelfCollectionSummary[],
  coverIndex: number,
) {
  let addedCoverCount = 0;

  for (const collection of collections) {
    if (addPreviewCover(covers, selectCollectionCover(collection, coverIndex))) {
      addedCoverCount += 1;
    }

    if (isShelfCoverPreviewFilled(covers)) {
      return addedCoverCount;
    }
  }

  return addedCoverCount;
}

function selectCollectionCover(collection: ShelfCollectionSummary, coverIndex: number) {
  return collection.covers[coverIndex] ?? (coverIndex === 0 ? collection.cover : '');
}

function addPreviewCover(covers: string[], cover: string) {
  const normalizedCover = cover.trim();

  if (normalizedCover && !covers.includes(normalizedCover)) {
    covers.push(normalizedCover);
    return true;
  }

  return false;
}

function isShelfCoverPreviewFilled(covers: string[]) {
  return covers.length === maxShelfCoverPreviewCount;
}
