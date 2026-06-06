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
      const {
        createMetadataScrapeJob,
        getMetadataJob,
        listMetadataBooks,
        listMetadataScrapeSources,
        updateMetadataBook,
      } = await import('../metadataService.js');
      const {updateAiIsbnConfig} = await import('../plugins/aiIsbn/aiIsbnConfigRepository.js');
      const {updateRakutenBooksConfig} = await import('../plugins/rakutenBooks/rakutenBooksConfigRepository.js');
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
        bookType: 'NovelPublished',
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
      assert.equal(firstBook.shelfBookType, 'NovelPublished');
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

      const results = await scrapeMetadataViaJob({createMetadataScrapeJob, getMetadataJob}, {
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
      assert.deepEqual(updatedBook?.subjects, []);

      const manuallyUpdatedBook = updateMetadataBook(firstBook.bookFileId, {
        author: 'Manual Author',
        cover: '/api/assets/covers/file-cover.jpg',
        coverThumbnail: '/api/assets/covers/file-cover.thumb.webp',
        description: 'Manual description.',
        isbn: 'manual-isbn',
        language: 'en',
        publishedAt: '2026',
        publisher: 'Manual Press',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: 'https://example.test/serial/manual',
        title: 'Manual Title',
      });

      assert.equal(manuallyUpdatedBook.currentMetadata.title, 'Manual Title');
      assert.equal(manuallyUpdatedBook.currentMetadata.author, 'Manual Author');
      assert.equal(manuallyUpdatedBook.currentMetadata.serialUrl, 'https://example.test/serial/manual');

      updateAiIsbnConfig({
        apiKey: 'ai-isbn-api-key',
        baseUrl: 'https://openai-compatible.example.test/v1/',
        concurrency: 3,
        model: 'gpt-isbn',
        timeoutMinutes: 5,
      });
      updateAiIsbnConfig({
        baseUrl: 'https://openai-compatible.example.test/v2/',
        concurrency: 3,
        model: 'gpt-isbn-updated',
        timeoutMinutes: 5,
      });
      updatePluginSettings({enabledPluginIds: ['ai-isbn']});

      assert.ok(listMetadataScrapeSources().some((source) => source.id === 'ai-isbn'));
      const storedAiIsbnConfigRow = database
        .prepare('SELECT value_json FROM app_settings WHERE key = ?')
        .get('plugin_config:ai-isbn') as {value_json: string};

      assert.ok(!storedAiIsbnConfigRow.value_json.includes('ai-isbn-api-key'));
      assert.ok(storedAiIsbnConfigRow.value_json.includes('https://openai-compatible.example.test/v2'));

      const originalAiFetch = globalThis.fetch;
      let aiFetchCallCount = 0;
      globalThis.fetch = async (request, init) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        aiFetchCallCount += 1;

        assert.equal(requestUrl, 'https://openai-compatible.example.test/v2/responses');
        assert.equal(init?.method, 'POST');
        assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer ai-isbn-api-key');

	        const body = JSON.parse(String(init?.body)) as {
	          input: string;
	          model: string;
	          stream: boolean;
	          tool_choice: string;
	          tools: Array<{type: string}>;
	        };

	        assert.equal(body.model, 'gpt-isbn-updated');
	        assert.equal(body.stream, true);
	        assert.equal(body.tool_choice, 'auto');
	        assert.deepEqual(body.tools, [{type: 'web_search'}]);
	        assert.ok(body.input.includes('Title: Manual Title'));
        assert.ok(body.input.includes('Author: Manual Author'));
        assert.ok(body.input.includes('Shelf type: Novel (Published)'));

        return new Response([
          'data: ',
	          JSON.stringify({
	            delta: JSON.stringify({
                author: 'AI Author',
	              confidence: 0.91,
                description: 'AI description.',
	              isbn: '978-1-4028-9462-6',
                language: 'ja',
                publishedAt: '2024-01',
                publisher: 'AI Publisher',
                title: 'AI Title',
	            }),
	            type: 'response.output_text.delta',
          }),
          '\n\n',
          'data: ',
          JSON.stringify({
            output_text: JSON.stringify({
              author: 'AI Author',
              confidence: 0.91,
              description: 'AI description.',
              isbn: '978-1-4028-9462-6',
              language: 'ja',
              publishedAt: '2024-01',
              publisher: 'AI Publisher',
              title: 'AI Title',
            }),
            type: 'response.output_text.done',
          }),
          '\n\n',
        ].join(''), {
          headers: {'Content-Type': 'text/event-stream'},
          status: 200,
        });
      };

      try {
        const aiResults = await scrapeMetadataViaJob({createMetadataScrapeJob, getMetadataJob}, {
          bookFileIds: [firstBook.bookFileId],
          sourceId: 'ai-isbn',
        });

        assert.equal(aiFetchCallCount, 1);
        assert.equal(aiResults[0]?.status, 'applied');
        assert.equal(aiResults[0]?.scrapedMetadata?.isbn, '9781402894626');
        assert.equal(aiResults[0]?.scrapedMetadata?.title, 'AI Title');
        assert.equal(aiResults[0]?.scrapedMetadata?.author, 'AI Author');
        assert.equal(aiResults[0]?.scrapedMetadata?.publisher, 'AI Publisher');
        assert.equal(aiResults[0]?.scrapedMetadata?.publishedAt, '2024-01');
        assert.equal(aiResults[0]?.scrapedMetadata?.serialUrl, 'https://example.test/serial/manual');

        const aiUpdatedBook = getCatalogBookById(firstBook.bookId);

        assert.equal(aiUpdatedBook?.isbn, '9781402894626');
        assert.equal(aiUpdatedBook?.title, 'AI Title');
        assert.equal(aiUpdatedBook?.author, 'AI Author');
      } finally {
        globalThis.fetch = originalAiFetch;
      }

      const webUploadsDirectoryPath = path.join(tempDirectoryPath, 'web-uploads');
      const webEpubPath = path.join(webUploadsDirectoryPath, 'web.epub');
      await fs.promises.mkdir(webUploadsDirectoryPath, {recursive: true});
      await writeEpub(webEpubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:title>Web Novel Title</dc:title>
              <dc:creator>Web Author</dc:creator>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });
      const webShelf = createShelf({
        bookType: 'NovelWeb',
        name: `Web Metadata ${Date.now()}`,
        uploadsPath: './web-uploads',
        watchedPath: '',
      });
      const webScanResult = await scanShelf(webShelf);
      const webBook = listMetadataBooks().find((book) => book.shelfId === webShelf.id);

      assert.equal(webScanResult.importedBookCount, 1);
      assert.ok(webBook);
      assert.equal(webBook.shelfBookType, 'NovelWeb');

      globalThis.fetch = async () => {
        throw new Error('AI fetch should not run for web novel shelves.');
      };

      try {
        const webAiResults = await scrapeMetadataViaJob({createMetadataScrapeJob, getMetadataJob}, {
          bookFileIds: [webBook.bookFileId],
          sourceId: 'ai-isbn',
        });

        assert.equal(webAiResults[0]?.status, 'skipped');
      } finally {
        globalThis.fetch = originalAiFetch;
      }

      updateMetadataBook(firstBook.bookFileId, {
        author: 'Manual Author',
        cover: '/api/assets/covers/file-cover.jpg',
        coverThumbnail: '/api/assets/covers/file-cover.thumb.webp',
        description: 'Manual description.',
        isbn: 'manual-isbn',
        language: 'en',
        publishedAt: '2026',
        publisher: 'Manual Press',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: 'https://example.test/serial/manual',
        title: 'Manual Title',
      });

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
        const rakutenResults = await scrapeMetadataViaJob({createMetadataScrapeJob, getMetadataJob}, {
          bookFileIds: [firstBook.bookFileId],
          sourceId: 'rakuten-books',
        });

        assert.equal(rakutenResults[0]?.status, 'applied');
        assert.equal(fetchCallCount, 2);
        assert.equal(rakutenResults[0]?.scrapedMetadata?.title, 'Manual Title Special Edition');
        assert.equal(rakutenResults[0]?.scrapedMetadata?.publishedAt, '2026年06月10日');
        assert.equal(rakutenResults[0]?.scrapedMetadata?.serialUrl, 'https://example.test/serial/manual');

        const rakutenUpdatedBook = getCatalogBookById(firstBook.bookId);

        assert.equal(rakutenUpdatedBook?.cover, '/api/assets/covers/file-cover.jpg');
        assert.equal(rakutenUpdatedBook?.coverThumbnail, '/api/assets/covers/file-cover.thumb.webp');
        assert.equal(rakutenUpdatedBook?.title, 'Manual Title Special Edition');
        assert.equal(rakutenUpdatedBook?.description, 'Rakuten description.');
        assert.equal(rakutenUpdatedBook?.publisher, 'KADOKAWA');
        assert.equal(rakutenUpdatedBook?.isbn, '9784040764382');
        assert.equal(rakutenUpdatedBook?.serialUrl, 'https://example.test/serial/manual');
        assert.deepEqual(rakutenUpdatedBook?.subjects, []);

        const identityRow = database
          .prepare(`
            SELECT source_id, external_id, external_url, isbn, matched_title, matched_author
            FROM book_metadata_identities
            WHERE book_id = ? AND source_id = ?
          `)
          .get(firstBook.bookId, 'rakuten-books') as {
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

type MetadataServiceModule = typeof import('../metadataService.js');

async function scrapeMetadataViaJob(
  service: Pick<MetadataServiceModule, 'createMetadataScrapeJob' | 'getMetadataJob'>,
  input: {
    bookFileIds: string[];
    sourceId: string;
  },
) {
  const {job} = service.createMetadataScrapeJob(input);
  const completedJob = await waitForMetadataJob(service, job.id);

  return completedJob.items.map((item) => ({
    bookFileId: item.bookFileId,
    bookId: item.bookId,
    error: item.error || undefined,
    previousMetadata: item.previousMetadata,
    scrapedMetadata: item.scrapedMetadata ?? undefined,
    status: item.status,
  }));
}

async function waitForMetadataJob(
  service: Pick<MetadataServiceModule, 'getMetadataJob'>,
  jobId: string,
) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const job = service.getMetadataJob(jobId);

    if (job?.status === 'completed') {
      return job;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  }

  throw new Error(`Metadata scrape job did not complete: ${jobId}`);
}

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
