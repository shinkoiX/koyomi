import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('creates a reusable library fixture and cascades shelf deletion', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {database} = await import('../database.js');
      const {getBookById} = await import('../books/bookRepository.js');
      const {isBookCompleted, markBookCompleted} = await import('../library/completedBookRepository.js');
      const {addFavoriteBook} = await import('../library/favoriteBookRepository.js');
      const {deleteShelf, getShelfById, listShelves} = await import('../library/shelfRepository.js');
      const {getTrackingDownloadJob} = await import('../tracking/trackingDownloadJobRepository.js');
      const {createLibraryTestFixture} = await import('./libraryTestFixture.js');
      const fixture = await createLibraryTestFixture({
        booksPerShelf: 2,
        jobsPerShelf: 2,
        shelfCount: 3,
      });
      const deletedShelf = fixture.shelves[0];
      const deletedShelfBooks = fixture.books.filter((book) => book.shelfId === deletedShelf.id);
      const deletedShelfJobs = fixture.downloadJobs.filter((job) =>
        fixture.subscriptions.some((subscription) =>
          subscription.id === job.subscriptionId && subscription.shelfId === deletedShelf.id));

      addFavoriteBook(deletedShelfBooks[0].id);
      assert.equal(markBookCompleted(deletedShelfBooks[1].id), true);
      assert.equal(isBookCompleted(deletedShelfBooks[1].id), true);
      assert.equal(listShelves().length, 3);
      assert.equal(fixture.books.length, 6);
      assert.equal(fixture.downloadJobs.length, 6);

      deleteShelf(deletedShelf.id);

      assert.equal(getShelfById(deletedShelf.id), null);
      assert.equal(listShelves().length, 2);
      assert.ok(deletedShelfBooks.every((book) => getBookById(book.id) === null));
      assert.ok(deletedShelfJobs.every((job) => getTrackingDownloadJob(job.id) === null));
      assert.equal(
        (database.prepare('SELECT COUNT(*) AS count FROM favorite_books').get() as {count: number}).count,
        0,
      );
      assert.equal(
        (database.prepare('SELECT COUNT(*) AS count FROM completed_books').get() as {count: number}).count,
        0,
      );
      assert.ok(getShelfById(fixture.shelves[1].id));
      assert.ok(getBookById(fixture.books[2].id));
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-library-workflow-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
