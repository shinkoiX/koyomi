import type {
  BookRecord,
  ShelfBookType,
  ShelfRecord,
  TrackingDownloadJobRecord,
  TrackingSubscriptionRecord,
} from '../types.js';

export interface LibraryTestFixture {
  books: BookRecord[];
  downloadJobs: TrackingDownloadJobRecord[];
  shelves: ShelfRecord[];
  subscriptions: TrackingSubscriptionRecord[];
}

export interface LibraryTestFixtureOptions {
  booksPerShelf?: number;
  jobsPerShelf?: number;
  shelfCount?: number;
}

const fixtureBookTypes: ShelfBookType[] = ['NovelPublished', 'NovelWeb', 'Manga'];

export async function createLibraryTestFixture(
  options: LibraryTestFixtureOptions = {},
): Promise<LibraryTestFixture> {
  const booksPerShelf = options.booksPerShelf ?? 2;
  const jobsPerShelf = options.jobsPerShelf ?? 2;
  const shelfCount = options.shelfCount ?? 3;
  const [{createBook}, {createShelf}, {createTrackingDownloadJob}, {upsertTrackingSubscription}] =
    await Promise.all([
      import('../books/bookRepository.js'),
      import('../library/shelfRepository.js'),
      import('../tracking/trackingDownloadJobRepository.js'),
      import('../tracking/trackingSubscriptionRepository.js'),
    ]);
  const shelves: ShelfRecord[] = [];
  const books: BookRecord[] = [];
  const subscriptions: TrackingSubscriptionRecord[] = [];
  const downloadJobs: TrackingDownloadJobRecord[] = [];

  for (let shelfIndex = 0; shelfIndex < shelfCount; shelfIndex += 1) {
    const shelf = createShelf({
      bookType: fixtureBookTypes[shelfIndex % fixtureBookTypes.length],
      name: `Fixture shelf ${shelfIndex + 1}`,
      uploadsPath: `./library/fixture-${shelfIndex + 1}`,
      watchedPath: '',
    });
    const shelfBooks: BookRecord[] = [];

    shelves.push(shelf);

    for (let bookIndex = 0; bookIndex < booksPerShelf; bookIndex += 1) {
      const bookNumber = books.length + 1;
      const book = createBook({
        author: `Fixture author ${bookNumber}`,
        contentFingerprint: `fixture-fingerprint-${bookNumber}`,
        cover: '',
        coverThumbnail: '',
        description: `Fixture description ${bookNumber}`,
        isbn: '',
        language: 'en',
        publishedAt: '',
        publisher: 'Fixture publisher',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: shelf.id,
        subjects: ['fixture'],
        title: `Fixture book ${bookNumber}`,
      });

      books.push(book);
      shelfBooks.push(book);
    }

    for (let jobIndex = 0; jobIndex < jobsPerShelf; jobIndex += 1) {
      const fixtureNumber = subscriptions.length + 1;
      const subscription = upsertTrackingSubscription({
        bookId: shelfBooks[jobIndex % shelfBooks.length].id,
        enabled: true,
        externalId: `fixture-work-${fixtureNumber}`,
        externalUrl: `https://example.invalid/works/fixture-${fixtureNumber}`,
        pluginId: 'fixture-tracker',
        shelfId: shelf.id,
        title: `Fixture subscription ${fixtureNumber}`,
      });

      subscriptions.push(subscription);
      downloadJobs.push(createTrackingDownloadJob({
        pluginId: subscription.pluginId,
        subscriptionId: subscription.id,
      }));
    }
  }

  return {
    books,
    downloadJobs,
    shelves,
    subscriptions,
  };
}
