import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';
import sharp from 'sharp';

test('builds manga reader payload and serves cached webp pages', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {createBookFile, getBookContentRevision, markBookFileMissing} = await import('../books/bookFileRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {upsertReadingProgress} = await import('../library/readingProgressRepository.js');
      const {ReaderResourceUnavailableError} = await import('../readerErrors.js');
      const {getMangaReaderBook, getMangaReaderPage} = await import('./mangaReaderService.js');
      const shelf = createShelf({
        bookType: 'Manga',
        name: 'Manga Shelf',
        uploadsPath: './library/uploads',
        watchedPath: './library/watched',
      });
      const book = createBook({
        author: 'Unknown author',
        contentFingerprint: 'series-fingerprint',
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
        title: 'Series',
      });
      const volume2 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 2.cbz', 'series-vol-2', 2);
      const volume1 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 1.cbz', 'series-vol-1', 1);

      upsertReadingProgress({
        bookId: book.id,
        bookProgress: 0.75,
        chapterId: volume2.id,
        chapterProgress: 1,
        chapterTitle: 'Series Vol 2',
        contentRevision: getBookContentRevision(book.id),
        paragraphIndex: 1,
        paragraphOffsetPx: 0,
      });

      assert.deepEqual(await getMangaReaderBook(book.id), {
        author: 'Unknown author',
        bookId: book.id,
        contentRevision: getBookContentRevision(book.id),
        pages: [
          {
            height: 1,
            imageUrl: buildExpectedMangaPageUrl(book.id, volume2.id, 0, 'original', 'rightToLeft', 'series-vol-2'),
            index: 0,
            parts: [
              {
                height: 1,
                imageUrl: `/api/books/${encodeURIComponent(book.id)}/manga/volumes/${encodeURIComponent(volume2.id)}/source-pages/0?v=series-vol-2`,
                width: 1,
              },
            ],
            sourcePageIndexes: [0],
            width: 1,
          },
          {
            height: 1,
            imageUrl: buildExpectedMangaPageUrl(book.id, volume2.id, 1, 'original', 'rightToLeft', 'series-vol-2'),
            index: 1,
            parts: [
              {
                height: 1,
                imageUrl: `/api/books/${encodeURIComponent(book.id)}/manga/volumes/${encodeURIComponent(volume2.id)}/source-pages/1?v=series-vol-2`,
                width: 1,
              },
            ],
            sourcePageIndexes: [1],
            width: 1,
          },
        ],
        readerKind: 'manga',
        selectedVolumeId: volume2.id,
        selectedVolumeTitle: 'Series Vol 2',
        title: 'Series',
        volumes: [
          {id: volume1.id, order: 0, pageCount: 1, title: 'Series Vol 1', volume: {number: 1, title: 'Series'}},
          {id: volume2.id, order: 1, pageCount: 2, title: 'Series Vol 2', volume: {number: 2, title: 'Series'}},
        ],
      });

      const {getMangaReaderSourcePage} = await import('./mangaReaderService.js');
      const sourcePage = await getMangaReaderSourcePage(book.id, volume2.id, 0);
      assert.equal(sourcePage.contentType, 'image/png');
      assert.deepEqual(sourcePage.buffer, onePixelPngBuffer);

      assert.equal((await getMangaReaderBook(book.id, volume1.id))?.selectedVolumeId, volume1.id);

      const page = await getMangaReaderPage(book.id, volume2.id, 1);

      assert.equal(page.contentType, 'image/webp');
      assert.equal(page.buffer.subarray(0, 4).toString('ascii'), 'RIFF');
      assert.equal(page.buffer.subarray(8, 12).toString('ascii'), 'WEBP');
      assert.ok((
        await fs.promises.stat(path.join(
          tempDirectoryPath,
          'data/manga-pages/series-vol-2/original/rightToLeft/1.webp',
        ))
      ).size > 0);
      await assert.rejects(() => getMangaReaderPage(book.id, volume2.id, 99), ReaderResourceUnavailableError);

      await assertTransformedMangaReaderPages({
        createBook,
        createBookFile,
        createShelf,
        getMangaReaderBook,
        getMangaReaderPage,
        tempDirectoryPath,
      });

      markBookFileMissing(volume2.id, new Date().toISOString());
      await assert.rejects(() => getMangaReaderPage(book.id, volume2.id, 0), ReaderResourceUnavailableError);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function assertTransformedMangaReaderPages(input: {
  createBook: typeof import('../books/bookRepository.js').createBook;
  createBookFile: typeof import('../books/bookFileRepository.js').createBookFile;
  createShelf: typeof import('../library/shelfRepository.js').createShelf;
  getMangaReaderBook: typeof import('./mangaReaderService.js').getMangaReaderBook;
  getMangaReaderPage: typeof import('./mangaReaderService.js').getMangaReaderPage;
  tempDirectoryPath: string;
}) {
  const shelf = input.createShelf({
    bookType: 'Manga',
    name: 'Layout Manga Shelf',
    uploadsPath: './library/uploads',
    watchedPath: './library/watched',
  });
  const book = input.createBook({
    author: 'Unknown author',
    contentFingerprint: 'layout-series-fingerprint',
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
    title: 'Layout Series',
  });
  const volume = await createVolumeFileWithEntries(
    input.createBookFile,
    shelf.id,
    book.id,
    'Layout Vol.cbz',
    'layout-vol',
    {
      '001.png': await createSolidPng(100, 150, '#dddddd'),
      '002.png': await createSplitPng(240, 100, '#ff0000', '#0000ff'),
      '003.png': await createSolidPng(100, 150, '#ff0000'),
      '004.png': await createSolidPng(100, 150, '#0000ff'),
      '005.png': await createSolidPng(100, 150, '#00ff00'),
    },
  );

  const singlePayload = await input.getMangaReaderBook(book.id, volume.id, 'single', 'rightToLeft');
  assert.deepEqual(singlePayload?.pages.map((page) => page.sourcePageIndexes), [
    [0],
    [1],
    [1],
    [2],
    [3],
    [4],
  ]);
  assert.deepEqual(
    singlePayload?.pages[1] && {
      height: singlePayload.pages[1].height,
      width: singlePayload.pages[1].width,
    },
    {height: 100, width: 120},
  );
  assert.equal(singlePayload?.volumes[0]?.pageCount, 6);

  const splitPage = await input.getMangaReaderPage(book.id, volume.id, 1, 'single', 'rightToLeft');
  const splitMetadata = await sharp(splitPage.buffer).metadata();
  assert.equal(splitMetadata.width, 120);
  assert.equal(splitMetadata.height, 100);
  assertMostlyBlue(await readImagePixel(splitPage.buffer, 60, 50));

  const doublePayload = await input.getMangaReaderBook(book.id, volume.id, 'double', 'rightToLeft');
  assert.deepEqual(doublePayload?.pages.map((page) => page.sourcePageIndexes), [
    [0],
    [1],
    [2, 3],
    [4],
  ]);
  assert.deepEqual(
    doublePayload?.pages[2] && {
      height: doublePayload.pages[2].height,
      width: doublePayload.pages[2].width,
    },
    {height: 150, width: 200},
  );
  assert.equal(doublePayload?.volumes[0]?.pageCount, 4);
  assert.ok((
    await fs.promises.stat(path.join(
      input.tempDirectoryPath,
      'data/manga-pages/layout-vol/double/rightToLeft/manifest.json',
    ))
  ).size > 0);

  const mergedPage = await input.getMangaReaderPage(book.id, volume.id, 2, 'double', 'rightToLeft');
  const mergedMetadata = await sharp(mergedPage.buffer).metadata();
  assert.equal(mergedMetadata.width, 200);
  assert.equal(mergedMetadata.height, 150);
  assertMostlyBlue(await readImagePixel(mergedPage.buffer, 50, 75));
  assertMostlyRed(await readImagePixel(mergedPage.buffer, 150, 75));
  assert.ok((
    await fs.promises.stat(path.join(
      input.tempDirectoryPath,
      'data/manga-pages/layout-vol/double/rightToLeft/2.webp',
    ))
  ).size > 0);

  const includeCoverVolume = await createVolumeFile(
    input.createBookFile,
    shelf.id,
    book.id,
    'Include Cover Vol.cbz',
    'include-cover-vol',
    4,
  );
  const excludedCoverPayload = await input.getMangaReaderBook(
    book.id,
    includeCoverVolume.id,
    'double',
    'rightToLeft',
  );
  assert.deepEqual(excludedCoverPayload?.pages.map((page) => page.sourcePageIndexes), [
    [0],
    [1, 2],
    [3],
  ]);

  const includedCoverPayload = await input.getMangaReaderBook(
    book.id,
    includeCoverVolume.id,
    'double',
    'rightToLeft',
    true,
  );
  assert.deepEqual(includedCoverPayload?.pages.map((page) => page.sourcePageIndexes), [
    [0, 1],
    [2, 3],
  ]);
  assert.equal(
    includedCoverPayload?.volumes.find((readerVolume) => readerVolume.id === includeCoverVolume.id)?.pageCount,
    2,
  );
  assert.equal(
    includedCoverPayload?.volumes.find((readerVolume) => readerVolume.id === volume.id)?.pageCount,
    5,
  );
  assert.equal(
    includedCoverPayload?.pages[0]?.imageUrl,
    buildExpectedMangaPageUrl(
      book.id,
      includeCoverVolume.id,
      0,
      'double',
      'rightToLeft',
      'include-cover-vol',
      true,
    ),
  );

  const includedCoverPage = await input.getMangaReaderPage(
    book.id,
    includeCoverVolume.id,
    0,
    'double',
    'rightToLeft',
    true,
  );
  const includedCoverMetadata = await sharp(includedCoverPage.buffer).metadata();
  assert.equal(includedCoverMetadata.width, 2);
  assert.equal(includedCoverMetadata.height, 1);
  assert.ok((
    await fs.promises.stat(path.join(
      input.tempDirectoryPath,
      'data/manga-pages/include-cover-vol/double/rightToLeft/cover-included-v2/0.webp',
    ))
  ).size > 0);

  const duplicatedCover = await createSplitPng(240, 100, '#ff0000', '#0000ff');
  const duplicatedCoverVolume = await createVolumeFileWithEntries(
    input.createBookFile,
    shelf.id,
    book.id,
    'Duplicated Cover Vol.cbz',
    'duplicated-cover-vol',
    {
      '001.png': duplicatedCover,
      '002.png': duplicatedCover,
      '003.png': await createSolidPng(100, 150, '#ff0000'),
      '004.png': await createSolidPng(100, 150, '#0000ff'),
    },
  );
  const excludedDuplicatedCoverPayload = await input.getMangaReaderBook(
    book.id,
    duplicatedCoverVolume.id,
    'double',
    'rightToLeft',
  );
  assert.deepEqual(excludedDuplicatedCoverPayload?.pages.map((page) => page.sourcePageIndexes), [
    [0],
    [1],
    [2, 3],
  ]);

  const includedDuplicatedCoverPayload = await input.getMangaReaderBook(
    book.id,
    duplicatedCoverVolume.id,
    'double',
    'rightToLeft',
    true,
  );
  assert.deepEqual(includedDuplicatedCoverPayload?.pages.map((page) => page.sourcePageIndexes), [
    [0, 1],
    [2, 3],
  ]);

  const duplicatedCoverPage = await input.getMangaReaderPage(
    book.id,
    duplicatedCoverVolume.id,
    0,
    'double',
    'rightToLeft',
    true,
  );
  const duplicatedCoverMetadata = await sharp(duplicatedCoverPage.buffer).metadata();
  assert.equal(duplicatedCoverMetadata.width, 480);
  assert.equal(duplicatedCoverMetadata.height, 100);

  await fs.promises.rm(path.join(process.cwd(), 'library/uploads/Layout Vol.cbz'));
  const cachedMergedPage = await input.getMangaReaderPage(book.id, volume.id, 2, 'double', 'rightToLeft');
  assert.deepEqual(cachedMergedPage, mergedPage);
}

async function createVolumeFile(
  createBookFile: typeof import('../books/bookFileRepository.js').createBookFile,
  shelfId: string,
  bookId: string,
  fileName: string,
  contentFingerprint: string,
  pageCount: number,
) {
  await writeMangaArchive(path.join(process.cwd(), 'library/uploads', fileName), createMangaEntries(pageCount));

  return createBookFile({
    bookId,
    contentFingerprint,
    fileMtime: Date.now(),
    fileName,
    fileSize: 1024,
    pageCount,
    lastScannedAt: new Date().toISOString(),
    shelfId,
    sourceType: 'upload',
    storedPath: `./library/uploads/${fileName}`,
  });
}

async function createVolumeFileWithEntries(
  createBookFile: typeof import('../books/bookFileRepository.js').createBookFile,
  shelfId: string,
  bookId: string,
  fileName: string,
  contentFingerprint: string,
  entries: Record<string, Buffer>,
) {
  await writeMangaArchive(path.join(process.cwd(), 'library/uploads', fileName), entries);

  return createBookFile({
    bookId,
    contentFingerprint,
    fileMtime: Date.now(),
    fileName,
    fileSize: 1024,
    pageCount: Object.keys(entries).length,
    lastScannedAt: new Date().toISOString(),
    shelfId,
    sourceType: 'upload',
    storedPath: `./library/uploads/${fileName}`,
  });
}

function buildExpectedMangaPageUrl(
  bookId: string,
  volumeId: string,
  pageIndex: number,
  pageLayout: string,
  pageTurnDirection: string,
  contentFingerprint: string,
  doublePageIncludesCover = false,
) {
  const searchParams = new URLSearchParams({
    pageLayout,
    pageTurnDirection,
    v: contentFingerprint,
  });

  if (doublePageIncludesCover) {
    searchParams.set('doublePageIncludesCover', 'true');
    searchParams.set('layoutVersion', '2');
  }

  return `/api/books/${bookId}/manga/volumes/${volumeId}/pages/${pageIndex}.webp?${searchParams.toString()}`;
}

function createMangaEntries(pageCount: number) {
  return Object.fromEntries(
    Array.from({length: pageCount}, (_, index) => [
      `${String(index + 1).padStart(3, '0')}.png`,
      onePixelPngBuffer,
    ]),
  );
}

async function createSolidPng(width: number, height: number, background: string) {
  return sharp({
    create: {
      background,
      channels: 3,
      height,
      width,
    },
  })
    .png()
    .toBuffer();
}

async function createSplitPng(width: number, height: number, leftBackground: string, rightBackground: string) {
  const rightWidth = Math.ceil(width / 2);
  const leftWidth = width - rightWidth;
  const rightHalf = await createSolidPng(rightWidth, height, rightBackground);

  return sharp({
    create: {
      background: leftBackground,
      channels: 3,
      height,
      width,
    },
  })
    .composite([{input: rightHalf, left: leftWidth, top: 0}])
    .png()
    .toBuffer();
}

async function readImagePixel(buffer: Buffer, x: number, y: number) {
  const {data, info} = await sharp(buffer)
    .raw()
    .toBuffer({resolveWithObject: true});
  const offset = (y * info.width + x) * info.channels;

  return {
    b: data[offset + 2],
    g: data[offset + 1],
    r: data[offset],
  };
}

function assertMostlyBlue(pixel: {b: number; g: number; r: number}) {
  assert.ok(pixel.b > 150);
  assert.ok(pixel.r < 100);
}

function assertMostlyRed(pixel: {b: number; g: number; r: number}) {
  assert.ok(pixel.r > 150);
  assert.ok(pixel.b < 100);
}

async function writeMangaArchive(mangaPath: string, entries: Record<string, Buffer>) {
  const zip = new JSZip();

  for (const [entryPath, content] of Object.entries(entries)) {
    zip.file(entryPath, content);
  }

  await fs.promises.mkdir(path.dirname(mangaPath), {recursive: true});
  await fs.promises.writeFile(mangaPath, await zip.generateAsync({type: 'nodebuffer'}));
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-reader-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

const onePixelPngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);
