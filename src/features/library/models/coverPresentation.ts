import type {BookBase, ShelfCollectionSummary} from './types';

type CoverSourceBook = Pick<BookBase, 'cover' | 'coverThumbnail'>;

interface ShelfCoverSelectionInput {
  books: CoverSourceBook[];
  collections: ShelfCollectionSummary[];
  standaloneBooks: CoverSourceBook[];
}

const maxShelfCoverPreviewCount = 8;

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
  const shuffledCollections = selectRandomItems(collections);

  for (let coverIndex = 0; !isShelfCoverPreviewFilled(covers); coverIndex += 1) {
    const addedCoverCount = addCollectionCoverRound(covers, shuffledCollections, coverIndex);

    if (addedCoverCount === 0) {
      break;
    }
  }

  if (isShelfCoverPreviewFilled(covers)) {
    return covers;
  }

  for (const book of selectRandomItems(standaloneBooks)) {
    addPreviewCover(covers, selectBookListCover(book));

    if (isShelfCoverPreviewFilled(covers)) {
      return covers;
    }
  }

  if (isShelfCoverPreviewFilled(covers)) {
    return covers;
  }

  for (const book of selectRandomItems(books)) {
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

function selectRandomItems<T>(items: T[]) {
  const randomizedItems = [...items];

  for (let index = randomizedItems.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(Math.random() * (index + 1));
    [randomizedItems[index], randomizedItems[targetIndex]] = [randomizedItems[targetIndex], randomizedItems[index]];
  }

  return randomizedItems;
}
