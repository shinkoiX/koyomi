import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('searches active catalog books by metadata and ignores missing files', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {BookNotFoundError, createBook, deleteBook} = await import('./bookRepository.js');
      const {createBookFile, getBookFileById, markBookFileMissing} = await import('./bookFileRepository.js');
      const {deleteLibraryBook} = await import('./bookDeletionService.js');
      const {searchCatalogBooks} = await import('./catalogBookRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Search Shelf',
        uploadsPath: './library/uploads',
        watchedPath: './library/watched',
      });
      const titleMatch = createIndexedBook({
        author: 'A. Writer',
        createBook,
        createBookFile,
        description: 'A quiet archive story.',
        fingerprint: 'fingerprint-title',
        isbn: '9780000000001',
        shelfId: shelf.id,
        storedPath: './library/uploads/title.epub',
        subjects: ['Archive'],
        title: 'Moon Archive',
      });
      const authorMatch = createIndexedBook({
        author: 'Sora Fields',
        createBook,
        createBookFile,
        description: 'A city story.',
        fingerprint: 'fingerprint-author',
        isbn: '9780000000002',
        shelfId: shelf.id,
        storedPath: './library/uploads/author.epub',
        subjects: ['Drama'],
        title: 'Glass City',
      });
      const subjectMatch = createIndexedBook({
        author: 'M. North',
        createBook,
        createBookFile,
        description: 'A mountain story.',
        fingerprint: 'fingerprint-subject',
        isbn: '9780000000003',
        shelfId: shelf.id,
        storedPath: './library/uploads/subject.epub',
        subjects: ['Botany'],
        title: 'Green Notes',
      });
      const descriptionMatch = createIndexedBook({
        author: 'N. West',
        createBook,
        createBookFile,
        description: 'Contains a nebula map.',
        fingerprint: 'fingerprint-description',
        isbn: '9780000000004',
        shelfId: shelf.id,
        storedPath: './library/uploads/description.epub',
        subjects: ['Space'],
        title: 'Star Cartography',
      });
      const isbnMatch = createIndexedBook({
        author: 'I. Code',
        createBook,
        createBookFile,
        description: 'Reference text.',
        fingerprint: 'fingerprint-isbn',
        isbn: '978-special-needle',
        shelfId: shelf.id,
        storedPath: './library/uploads/isbn.epub',
        subjects: ['Reference'],
        title: 'Numbered Index',
      });
      const missingBook = createIndexedBook({
        author: 'Ghost Author',
        createBook,
        createBookFile,
        description: 'Hidden nebula entry.',
        fingerprint: 'fingerprint-missing',
        isbn: '9780000000005',
        shelfId: shelf.id,
        storedPath: './library/uploads/missing.epub',
        subjects: ['Nebula'],
        title: 'Missing Nebula',
      });
      markBookFileMissing(missingBook.fileId, new Date().toISOString());

      createIndexedBook({
        author: 'Literal Author',
        createBook,
        createBookFile,
        description: 'Reference',
        fingerprint: 'fingerprint-literal',
        isbn: '9780000000006',
        shelfId: shelf.id,
        storedPath: './library/uploads/literal.epub',
        subjects: ['Reference'],
        title: '100%_Literal',
      });

      for (let index = 0; index < 25; index += 1) {
        createIndexedBook({
          author: 'Limit Author',
          createBook,
          createBookFile,
          description: 'Limit fixture',
          fingerprint: `fingerprint-limit-${index}`,
          isbn: `978-limit-${index}`,
          shelfId: shelf.id,
          storedPath: `./library/uploads/limit-${index}.epub`,
          subjects: ['Limit'],
          title: `Limit Book ${index}`,
        });
      }

      assert.deepEqual(searchCatalogBooks('moon', 8).map((book) => book.id), [titleMatch.bookId]);
      assert.deepEqual(searchCatalogBooks('sora', 8).map((book) => book.id), [authorMatch.bookId]);
      assert.deepEqual(searchCatalogBooks('botany', 8).map((book) => book.id), [subjectMatch.bookId]);
      assert.deepEqual(searchCatalogBooks('nebula', 8).map((book) => book.id), [descriptionMatch.bookId]);
      assert.deepEqual(searchCatalogBooks('special-needle', 8).map((book) => book.id), [isbnMatch.bookId]);
      assert.deepEqual(searchCatalogBooks('%_', 8).map((book) => book.title), ['100%_Literal']);
      assert.equal(searchCatalogBooks('limit', 99).length, 20);
      assert.equal(searchCatalogBooks('l', 8).length, 0);

      deleteBook(titleMatch.bookId);

      assert.deepEqual(searchCatalogBooks('moon', 8), []);
      assert.equal(getBookFileById(titleMatch.fileId), null);
      assert.throws(() => deleteBook(titleMatch.bookId), BookNotFoundError);

      const sourceDeletePath = path.join(tempDirectoryPath, 'library/uploads/source-delete.epub');
      await fs.promises.mkdir(path.dirname(sourceDeletePath), {recursive: true});
      await fs.promises.writeFile(sourceDeletePath, 'source file');
      const sourceDeleteBook = createIndexedBook({
        author: 'Disk Author',
        createBook,
        createBookFile,
        description: 'Removable source.',
        fingerprint: 'fingerprint-source-delete',
        isbn: '978-source-delete',
        shelfId: shelf.id,
        storedPath: './library/uploads/source-delete.epub',
        subjects: ['Disk'],
        title: 'Source Delete',
      });

      await deleteLibraryBook({bookId: sourceDeleteBook.bookId, deleteSourceFiles: true});

      assert.equal(fs.existsSync(sourceDeletePath), false);
      assert.equal(getBookFileById(sourceDeleteBook.fileId), null);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

type CreateBook = typeof import('./bookRepository.js').createBook;
type CreateBookFile = typeof import('./bookFileRepository.js').createBookFile;

function createIndexedBook(input: {
  author: string;
  createBook: CreateBook;
  createBookFile: CreateBookFile;
  description: string;
  fingerprint: string;
  isbn: string;
  shelfId: string;
  storedPath: string;
  subjects: string[];
  title: string;
}) {
  const book = input.createBook({
    author: input.author,
    contentFingerprint: input.fingerprint,
    cover: '',
    coverThumbnail: '',
    description: input.description,
    isbn: input.isbn,
    language: 'en',
    publishedAt: '',
    publisher: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    serialUrl: '',
    shelfId: input.shelfId,
    subjects: input.subjects,
    title: input.title,
  });
  const bookFile = input.createBookFile({
    bookId: book.id,
    contentFingerprint: input.fingerprint,
    fileMtime: Date.now(),
    fileName: path.basename(input.storedPath),
    fileSize: 1024,
    lastScannedAt: new Date().toISOString(),
    shelfId: input.shelfId,
    sourceType: 'upload',
    storedPath: input.storedPath,
  });

  return {
    bookId: book.id,
    fileId: bookFile.id,
  };
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-book-repository-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
