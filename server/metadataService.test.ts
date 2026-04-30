import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('lists active metadata books and refreshes metadata from EPUB files', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {getCatalogBookById} = await import('./bookRepository.js');
      const {listMetadataBooks, scrapeMetadata, updateMetadataBook} = await import('./metadataService.js');
      const {createShelf} = await import('./shelfRepository.js');
      const {scanShelf} = await import('./shelfScanner.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'uploads');
      const firstEpubPath = path.join(uploadsDirectoryPath, 'first.epub');
      const secondEpubPath = path.join(uploadsDirectoryPath, 'second.epub');

      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});
      await writeEpub(firstEpubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:title>Original Title</dc:title>
              <dc:creator>Original Author</dc:creator>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });
      await writeEpub(secondEpubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:title>Second Title</dc:title>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const shelf = createShelf({
        bookType: 'Novel',
        name: `Metadata ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(shelf);

      const metadataBooks = listMetadataBooks();

      assert.equal(metadataBooks.length, 2);
      const firstBook = metadataBooks.find((book) => book.fileName === 'first.epub');
      const secondBook = metadataBooks.find((book) => book.fileName === 'second.epub');

      assert.ok(firstBook);
      assert.ok(secondBook);
      assert.equal(firstBook.currentMetadata.title, 'Original Title');
      assert.equal(firstBook.currentMetadata.author, 'Original Author');

      await writeEpub(firstEpubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:title>Refreshed Title</dc:title>
              <dc:creator>Refreshed Author</dc:creator>
              <dc:description>Refreshed description.</dc:description>
              <dc:publisher>Refreshed Press</dc:publisher>
              <dc:language>ja</dc:language>
              <dc:date>2026-04-30</dc:date>
              <dc:identifier opf:scheme="ISBN">978-1-4028-9462-6</dc:identifier>
              <dc:subject>Light Novel</dc:subject>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });
      await fs.promises.rm(secondEpubPath);

      const results = await scrapeMetadata({
        bookFileIds: [firstBook.bookFileId, secondBook.bookFileId],
        sourceId: 'file-metadata',
      });

      assert.equal(results.length, 2);
      assert.deepEqual(results.map((result) => result.status).sort(), ['applied', 'error']);
      const appliedResult = results.find((result) => result.status === 'applied');

      assert.equal(appliedResult?.previousMetadata.title, 'Original Title');
      assert.equal(appliedResult?.scrapedMetadata?.title, 'Refreshed Title');

      const updatedBook = getCatalogBookById(firstBook.bookId);

      assert.equal(updatedBook?.title, 'Refreshed Title');
      assert.equal(updatedBook?.author, 'Refreshed Author');
      assert.equal(updatedBook?.description, 'Refreshed description.');
      assert.equal(updatedBook?.publisher, 'Refreshed Press');
      assert.equal(updatedBook?.language, 'ja');
      assert.equal(updatedBook?.publishedAt, '2026-04-30');
      assert.equal(updatedBook?.isbn, '9781402894626');
      assert.deepEqual(updatedBook?.subjects, ['Light Novel']);

      const manuallyUpdatedBook = updateMetadataBook(firstBook.bookFileId, {
        author: 'Manual Author',
        cover: '',
        coverThumbnail: '',
        description: 'Manual description.',
        isbn: 'manual-isbn',
        language: 'en',
        publishedAt: '2026',
        publisher: 'Manual Press',
        subjects: ['Manual', 'Edited'],
        title: 'Manual Title',
      });

      assert.equal(manuallyUpdatedBook.currentMetadata.title, 'Manual Title');
      assert.equal(manuallyUpdatedBook.currentMetadata.author, 'Manual Author');
      assert.deepEqual(manuallyUpdatedBook.currentMetadata.subjects, ['Manual', 'Edited']);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-metadata-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

async function writeEpub(
  epubPath: string,
  input: {
    opfPath: string;
    opf: string;
  },
) {
  const zip = new JSZip();

  zip.file(
    'META-INF/container.xml',
    `
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="${input.opfPath}" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>
    `,
  );
  zip.file(input.opfPath, input.opf);

  await fs.promises.writeFile(epubPath, await zip.generateAsync({type: 'nodebuffer'}));
}
