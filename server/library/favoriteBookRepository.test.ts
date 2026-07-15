import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('adds and removes favorite books idempotently', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {createBookFile} = await import('../books/bookFileRepository.js');
      const {
        getBookDetail,
        getFavoriteCatalogPage,
        getLibraryCatalogPage,
        getShelfCatalogPage,
      } = await import('../catalogService.js');
      const {createShelf} = await import('./shelfRepository.js');
      const {
        addFavoriteBook,
        listFavoriteBooksByShelfId,
        removeFavoriteBook,
      } = await import('./favoriteBookRepository.js');
      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Favorites Shelf',
        uploadsPath: './library/uploads',
        watchedPath: './library/watched',
      });
      const book = createBook({
        author: 'Favorite Author',
        contentFingerprint: 'favorite-fingerprint',
        cover: '',
        coverThumbnail: '',
        description: '',
        isbn: '',
        language: '',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: shelf.id,
        subjects: [],
        title: 'Favorite Book',
      });

      createBookFile({
        bookId: book.id,
        contentFingerprint: book.contentFingerprint,
        fileMtime: Date.now(),
        fileName: 'favorite.epub',
        fileSize: 1024,
        lastScannedAt: new Date().toISOString(),
        shelfId: shelf.id,
        sourceType: 'upload',
        storedPath: './library/uploads/favorite.epub',
      });

      assert.deepEqual(listFavoriteBooksByShelfId().get(shelf.id) ?? [], []);
      assert.equal(getBookDetail(book.id)?.book.isFavorite, false);
      assert.equal(getShelfCatalogPage(shelf.id, 0, 20)?.books.items[0].isFavorite, false);
      const libraryBookBeforeFavorite = getLibraryCatalogPage(0, 20).items.find(
        (item) => item.type === 'book' && item.book.id === book.id,
      );
      assert.equal(libraryBookBeforeFavorite?.type === 'book' && libraryBookBeforeFavorite.book.isFavorite, false);

      addFavoriteBook(book.id);
      addFavoriteBook(book.id);

      assert.deepEqual(
        (listFavoriteBooksByShelfId().get(shelf.id) ?? []).map((favoriteBook) => favoriteBook.id),
        [book.id],
      );
      assert.equal(getBookDetail(book.id)?.book.isFavorite, true);
      assert.equal(getShelfCatalogPage(shelf.id, 0, 20)?.books.items[0].isFavorite, true);
      assert.equal(getFavoriteCatalogPage(0, 20).items[0].isFavorite, true);
      const libraryBookAfterFavorite = getLibraryCatalogPage(0, 20).items.find(
        (item) => item.type === 'book' && item.book.id === book.id,
      );
      assert.equal(libraryBookAfterFavorite?.type === 'book' && libraryBookAfterFavorite.book.isFavorite, true);

      removeFavoriteBook(book.id);
      removeFavoriteBook(book.id);

      assert.deepEqual(listFavoriteBooksByShelfId().get(shelf.id) ?? [], []);
      assert.equal(getBookDetail(book.id)?.book.isFavorite, false);
      assert.deepEqual(getFavoriteCatalogPage(0, 20).items, []);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-favorite-repository-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
