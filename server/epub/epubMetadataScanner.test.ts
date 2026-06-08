import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';
import sharp from 'sharp';

import {scanEpubMetadata} from './epubMetadataScanner.js';

test('reads OPF metadata and extracts an EPUB 3 cover image', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const epubPath = path.join(tempDirectoryPath, 'book.epub');
    const coversPath = path.join(tempDirectoryPath, 'covers');
    const fingerprint = 'abc123';

    await writeEpub(epubPath, {
      coverPath: 'OPS/images/cover.png',
      opf: `
        <package xmlns:dc="http://purl.org/dc/elements/1.1/">
          <metadata>
            <dc:title>Collected Stories</dc:title>
            <dc:creator>First Author</dc:creator>
            <dc:creator>Second Author</dc:creator>
            <dc:description>A compact description.</dc:description>
            <dc:publisher>Koyomi Press</dc:publisher>
            <dc:language>en</dc:language>
            <dc:date>2024-01-31</dc:date>
            <dc:identifier opf:scheme="ISBN">978-1-4028-9462-6</dc:identifier>
            <dc:source>https://kakuyomu.jp/works/16817330662422093388</dc:source>
            <dc:subject>Fiction</dc:subject>
            <dc:subject>Adventure</dc:subject>
          </metadata>
          <manifest>
            <item id="cover" href="images/cover.png" media-type="image/png" properties="cover-image"/>
          </manifest>
        </package>
      `,
      opfPath: 'OPS/content.opf',
    });

    const metadata = await scanEpubMetadata({
      contentFingerprint: fingerprint,
      coverDirectoryPath: coversPath,
      coverPublicBasePath: '/covers',
      fallbackTitle: 'Fallback Title',
      filePath: epubPath,
    });

    assert.equal(metadata.title, 'Collected Stories');
    assert.equal(metadata.author, 'First Author, Second Author');
    assert.equal(metadata.description, 'A compact description.');
    assert.equal(metadata.publisher, 'Koyomi Press');
    assert.equal(metadata.language, 'en');
    assert.equal(metadata.publishedAt, '2024-01-31');
    assert.equal(metadata.isbn, '9781402894626');
    assert.equal(metadata.serialUrl, 'https://kakuyomu.jp/works/16817330662422093388');
    assert.equal(metadata.serialStartedAt, '');
    assert.equal(metadata.serialUpdatedAt, '');
    assert.deepEqual(metadata.subjects, ['Fiction', 'Adventure']);
    assert.equal(metadata.cover, `/covers/${fingerprint}.png`);
    assert.equal(metadata.coverThumbnail, `/covers/${fingerprint}.thumb.webp`);
    assert.deepEqual(await fs.promises.readFile(path.join(coversPath, `${fingerprint}.png`)), await pngCoverBufferPromise);
    assert.ok((await fs.promises.stat(path.join(coversPath, `${fingerprint}.thumb.webp`))).size > 0);
  });
});

test('extracts an EPUB 2 cover image declared through metadata meta cover', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const epubPath = path.join(tempDirectoryPath, 'book.epub');
    const coversPath = path.join(tempDirectoryPath, 'covers');
    const fingerprint = 'def456';

    await writeEpub(epubPath, {
      coverPath: 'OEBPS/cover.jpg',
      opf: `
        <package xmlns:dc="http://purl.org/dc/elements/1.1/">
          <metadata>
            <dc:title>Legacy EPUB</dc:title>
            <meta name="cover" content="cover-image"/>
          </metadata>
          <manifest>
            <item id="cover-image" href="cover.jpg" media-type="image/jpeg"/>
          </manifest>
        </package>
      `,
      opfPath: 'OEBPS/content.opf',
    });

    const metadata = await scanEpubMetadata({
      contentFingerprint: fingerprint,
      coverDirectoryPath: coversPath,
      coverPublicBasePath: '/covers',
      fallbackTitle: 'Fallback Title',
      filePath: epubPath,
    });

    assert.equal(metadata.cover, `/covers/${fingerprint}.jpg`);
    assert.equal(metadata.coverThumbnail, `/covers/${fingerprint}.thumb.webp`);
    assert.deepEqual(await fs.promises.readFile(path.join(coversPath, `${fingerprint}.jpg`)), await jpegCoverBufferPromise);
    assert.ok((await fs.promises.stat(path.join(coversPath, `${fingerprint}.thumb.webp`))).size > 0);
  });
});

test('reads Syosetu serial URL from dc identifier', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const epubPath = path.join(tempDirectoryPath, 'syosetu.epub');
    const coversPath = path.join(tempDirectoryPath, 'covers');

    await writeEpub(epubPath, {
      opf: `
        <package xmlns:dc="http://purl.org/dc/elements/1.1/">
          <metadata>
            <dc:title>Syosetu Work</dc:title>
            <dc:identifier>syosetu:N8810EU</dc:identifier>
          </metadata>
          <manifest></manifest>
        </package>
      `,
      opfPath: 'OEBPS/content.opf',
    });

    const metadata = await scanEpubMetadata({
      contentFingerprint: 'syosetu123',
      coverDirectoryPath: coversPath,
      coverPublicBasePath: '/covers',
      fallbackTitle: 'Fallback Title',
      filePath: epubPath,
    });

    assert.equal(metadata.serialUrl, 'https://ncode.syosetu.com/n8810eu/');
  });
});

test('reads web serial metadata from OPF meta tags and Kakuyomu identifiers', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const epubPath = path.join(tempDirectoryPath, 'book.epub');

    await writeEpub(epubPath, {
      opf: `
        <package xmlns:dc="http://purl.org/dc/elements/1.1/">
          <metadata>
            <dc:identifier>kakuyomu:16817330662422093388</dc:identifier>
            <dc:title>Kakuyomu Export</dc:title>
            <meta name="serialURL" content="https://kakuyomu.jp/works/16817330662422093388"/>
            <meta name="StartedAt" content="2023-09-30T13:33:03Z"/>
            <meta name="UpdatedAt" content="2026-06-06T11:03:48Z"/>
          </metadata>
          <manifest></manifest>
        </package>
      `,
      opfPath: 'content.opf',
    });

    const metadata = await scanEpubMetadata({
      contentFingerprint: 'ghi789',
      fallbackTitle: 'Fallback Title',
      filePath: epubPath,
    });

    assert.equal(metadata.serialUrl, 'https://kakuyomu.jp/works/16817330662422093388');
    assert.equal(metadata.serialStartedAt, '2023-09-30T13:33:03Z');
    assert.equal(metadata.serialUpdatedAt, '2026-06-06T11:03:48Z');
  });
});

test('falls back to caller defaults when optional metadata is absent', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const epubPath = path.join(tempDirectoryPath, 'book.epub');

    await writeEpub(epubPath, {
      opf: `
        <package xmlns:dc="http://purl.org/dc/elements/1.1/">
          <metadata></metadata>
          <manifest></manifest>
        </package>
      `,
      opfPath: 'content.opf',
    });

    const metadata = await scanEpubMetadata({
      contentFingerprint: 'ghi789',
      coverDirectoryPath: path.join(tempDirectoryPath, 'covers'),
      coverPublicBasePath: '/covers',
      fallbackTitle: 'Fallback Title',
      filePath: epubPath,
    });

    assert.equal(metadata.title, 'Fallback Title');
    assert.equal(metadata.author, '');
    assert.equal(metadata.cover, '');
    assert.equal(metadata.coverThumbnail, '');
    assert.deepEqual(metadata.subjects, []);
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-epub-test-'));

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
    coverPath?: string;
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

  if (input.coverPath) {
    zip.file(input.coverPath, await selectTestCoverBuffer(input.coverPath));
  }

  await fs.promises.writeFile(epubPath, await zip.generateAsync({type: 'nodebuffer'}));
}

async function selectTestCoverBuffer(coverPath: string) {
  return path.extname(coverPath).toLowerCase() === '.png'
    ? pngCoverBufferPromise
    : jpegCoverBufferPromise;
}

const pngCoverBufferPromise = sharp({
  create: {
    background: {alpha: 1, b: 48, g: 96, r: 192},
    channels: 3,
    height: 12,
    width: 8,
  },
})
  .png()
  .toBuffer();

const jpegCoverBufferPromise = sharp({
  create: {
    background: {alpha: 1, b: 64, g: 32, r: 180},
    channels: 3,
    height: 12,
    width: 8,
  },
})
  .jpeg({quality: 90})
  .toBuffer();
