import {selectRandomCovers} from './shelfCollections.js';

interface BalancedShelfCoverInput {
  books: Array<{cover: string; coverThumbnail?: string}>;
  collections: Array<{covers: string[]; id: string}>;
  count: number;
  excludedCovers: string[];
  standaloneBooks: Array<{cover: string; coverThumbnail?: string; id: string}>;
}

interface CoverBucket {
  covers: string[];
  id: string;
}

export function selectBalancedShelfCovers({
  books,
  collections,
  count,
  excludedCovers,
  standaloneBooks,
}: BalancedShelfCoverInput) {
  const collectionBuckets = collections.map((collection) => ({
    covers: dedupeCovers(collection.covers),
    id: collection.id,
  }));
  const standaloneBuckets = standaloneBooks.map((book) => ({
    covers: dedupeCovers([selectCatalogBookCover(book)]),
    id: `standalone:${book.id}`,
  }));
  const primaryBuckets = collectionBuckets.length > 0 ? collectionBuckets : standaloneBuckets;
  const selectedCovers = selectBalancedCoversFromBuckets(primaryBuckets, count, excludedCovers);

  if (selectedCovers.length === count) {
    return selectedCovers;
  }

  const fallbackBuckets = collectionBuckets.length > 0 ? standaloneBuckets : [
    {
      covers: dedupeCovers(books.map(selectCatalogBookCover)),
      id: 'all-books',
    },
  ];

  return [
    ...selectedCovers,
    ...selectBalancedCoversFromBuckets(
      fallbackBuckets,
      count - selectedCovers.length,
      excludedCovers,
      selectedCovers,
    ),
  ];
}

function selectCatalogBookCover(book: {cover: string; coverThumbnail?: string}) {
  return book.coverThumbnail || book.cover;
}

function dedupeCovers(covers: string[]) {
  const uniqueCovers: string[] = [];

  for (const cover of covers) {
    const normalizedCover = cover.trim();

    if (normalizedCover && !uniqueCovers.includes(normalizedCover)) {
      uniqueCovers.push(normalizedCover);
    }
  }

  return uniqueCovers;
}

function selectBalancedCoversFromBuckets(
  buckets: CoverBucket[],
  count: number,
  excludedCovers: string[],
  alreadySelectedCovers: string[] = [],
) {
  const selectedCovers = [...alreadySelectedCovers];
  const newlySelectedCovers: string[] = [];
  const shuffledBuckets = selectRandomCovers(buckets, buckets.length);

  addBalancedBucketCovers({
    buckets: shuffledBuckets,
    count,
    excludedCovers,
    newlySelectedCovers,
    selectedCovers,
  });

  if (newlySelectedCovers.length < count) {
    addBalancedBucketCovers({
      buckets: shuffledBuckets,
      count,
      excludedCovers: [],
      newlySelectedCovers,
      selectedCovers,
    });
  }

  return newlySelectedCovers;
}

function addBalancedBucketCovers({
  buckets,
  count,
  excludedCovers,
  newlySelectedCovers,
  selectedCovers,
}: {
  buckets: CoverBucket[];
  count: number;
  excludedCovers: string[];
  newlySelectedCovers: string[];
  selectedCovers: string[];
}) {
  while (newlySelectedCovers.length < count) {
    let addedCoverCount = 0;

    for (const bucket of buckets) {
      const candidateCovers = bucket.covers.filter((cover) =>
        !excludedCovers.includes(cover) && !selectedCovers.includes(cover),
      );
      const [cover] = selectRandomCovers(candidateCovers, 1);

      if (!cover) {
        continue;
      }

      selectedCovers.push(cover);
      newlySelectedCovers.push(cover);
      addedCoverCount += 1;

      if (newlySelectedCovers.length === count) {
        return;
      }
    }

    if (addedCoverCount === 0) {
      return;
    }
  }
}
