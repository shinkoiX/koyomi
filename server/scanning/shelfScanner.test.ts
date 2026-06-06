import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('skips unchanged EPUB files on subsequent scans', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createShelf} = await import('../library/shelfRepository.js');
      const {scanShelf, UnsupportedShelfScanError} = await import('./shelfScanner.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'uploads');
      const epubPath = path.join(uploadsDirectoryPath, 'book.epub');

      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});
      await writeEpub(epubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:title>Incremental Scan</dc:title>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: `Incremental Scan ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      const firstResult = await scanShelf(shelf);
      const secondResult = await scanShelf(shelf);

      assert.equal(firstResult.scannedFileCount, 1);
      assert.equal(firstResult.importedBookCount, 1);
      assert.equal(firstResult.unchangedFileCount, 0);
      assert.equal(firstResult.updatedFileCount, 0);

      assert.equal(secondResult.scannedFileCount, 1);
      assert.equal(secondResult.importedBookCount, 0);
      assert.equal(secondResult.updatedFileCount, 0);
      assert.equal(secondResult.unchangedFileCount, 1);
      assert.deepEqual(secondResult.errors, []);

      const mangaShelf = createShelf({
        bookType: 'Manga',
        name: `Manga Scan ${Date.now()}`,
        uploadsPath: './manga-uploads',
        watchedPath: '',
      });

      await assert.rejects(() => scanShelf(mangaShelf), UnsupportedShelfScanError);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-scan-test-'));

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
