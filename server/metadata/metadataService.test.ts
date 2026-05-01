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
      process.env.KOYOMI_PUBLIC_ORIGIN = 'https://test-koyomi.shinkoi.com';
      process.env.KOYOMI_SECRET_KEY = 'metadata-service-test-secret';
      process.env.RAKUTEN_BOOKS_SEARCH_URL = 'https://openapi.rakuten.example.test/search';

      const {database} = await import('../database.js');
      const {updatePluginSettings} = await import('../settings/pluginSettingsRepository.js');
      const {getCatalogBookById} = await import('../books/catalogBookRepository.js');
      const {listMetadataBooks, listMetadataScrapeSources, scrapeMetadata, updateMetadataBook} = await import('../metadataService.js');
      const {updateRakutenBooksConfig} = await import('../settings/pluginConfigRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {scanShelf} = await import('../scanning/shelfScanner.js');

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
        cover: '/api/assets/covers/file-cover.jpg',
        coverThumbnail: '/api/assets/covers/file-cover.thumb.webp',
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

      updateRakutenBooksConfig({
        accessKey: 'rakuten-access-key',
        applicationId: 'rakuten-application-id',
      });
      updatePluginSettings({enabledPluginIds: ['rakuten-books']});

      assert.ok(listMetadataScrapeSources().some((source) => source.id === 'rakuten-books'));
      const storedConfigRow = database
        .prepare('SELECT value_json FROM app_settings WHERE key = ?')
        .get('plugin_config:rakuten-books') as {value_json: string};

      assert.ok(!storedConfigRow.value_json.includes('rakuten-access-key'));
      assert.ok(!storedConfigRow.value_json.includes('rakuten-application-id'));

      const originalFetch = globalThis.fetch;
      let fetchCallCount = 0;
      globalThis.fetch = async (request) => {
        fetchCallCount += 1;
        const requestUrl = new URL(request instanceof Request ? request.url : String(request));

        assert.equal(requestUrl.searchParams.get('title'), 'Manual Title');
        assert.equal(requestUrl.searchParams.get('author'), 'Manual Author');
        assert.equal(requestUrl.searchParams.get('applicationId'), 'rakuten-application-id');
        assert.equal(requestUrl.searchParams.get('accessKey'), 'rakuten-access-key');

        if (fetchCallCount === 1) {
          return new Response(JSON.stringify({error: 'rate limited'}), {
            headers: {'Retry-After': '0.01'},
            status: 429,
          });
        }

        return new Response(JSON.stringify({
          Items: [
            {
              author: 'Different Author',
              booksGenreId: '001004008006',
              isbn: '9780000000000',
              itemCaption: 'Wrong description.',
              itemUrl: 'https://books.rakuten.co.jp/rb/00000000/',
              largeImageUrl: 'https://example.test/wrong-cover.jpg',
              publisherName: 'Wrong Publisher',
              salesDate: '2026年07月10日頃',
              title: 'Different Title',
            },
            {
              author: 'Manual Author/Other Illustrator',
              booksGenreId: '001004008006',
              isbn: '9784040764382',
              itemCaption: 'Rakuten description.',
              itemUrl: 'https://books.rakuten.co.jp/rb/18593324/',
              largeImageUrl: 'https://example.test/rakuten-cover.jpg',
              publisherName: 'KADOKAWA',
              salesDate: '2026年06月10日頃',
              title: 'Manual Title Special Edition',
            },
          ],
        }), {
          headers: {'Content-Type': 'application/json'},
          status: 200,
        });
      };

      try {
        const rakutenResults = await scrapeMetadata({
          bookFileIds: [firstBook.bookFileId],
          sourceId: 'rakuten-books',
        });

        assert.equal(rakutenResults[0]?.status, 'applied');
        assert.equal(fetchCallCount, 2);
        assert.equal(rakutenResults[0]?.scrapedMetadata?.title, 'Manual Title Special Edition');
        assert.equal(rakutenResults[0]?.scrapedMetadata?.publishedAt, '2026年06月10日');
        assert.deepEqual(rakutenResults[0]?.scrapedMetadata?.subjects, ['Manual', 'Edited']);

        const rakutenUpdatedBook = getCatalogBookById(firstBook.bookId);

        assert.equal(rakutenUpdatedBook?.cover, '/api/assets/covers/file-cover.jpg');
        assert.equal(rakutenUpdatedBook?.coverThumbnail, '/api/assets/covers/file-cover.thumb.webp');
        assert.equal(rakutenUpdatedBook?.title, 'Manual Title Special Edition');
        assert.equal(rakutenUpdatedBook?.description, 'Rakuten description.');
        assert.equal(rakutenUpdatedBook?.publisher, 'KADOKAWA');
        assert.equal(rakutenUpdatedBook?.isbn, '9784040764382');
        assert.deepEqual(rakutenUpdatedBook?.subjects, ['Manual', 'Edited']);

        const identityRow = database
          .prepare(`
            SELECT source_id, external_id, external_url, isbn, matched_title, matched_author
            FROM book_metadata_identities
            WHERE book_id = ?
          `)
          .get(firstBook.bookId) as {
            external_id: string;
            external_url: string;
            isbn: string;
            matched_author: string;
            matched_title: string;
            source_id: string;
          };

        assert.equal(identityRow.source_id, 'rakuten-books');
        assert.equal(identityRow.external_id, '18593324');
        assert.equal(identityRow.external_url, 'https://books.rakuten.co.jp/rb/18593324/');
        assert.equal(identityRow.isbn, '9784040764382');
        assert.equal(identityRow.matched_title, 'Manual Title Special Edition');
        assert.equal(identityRow.matched_author, 'Manual Author/Other Illustrator');
      } finally {
        globalThis.fetch = originalFetch;
      }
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
