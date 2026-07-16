import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import JSZip from 'jszip';
import sharp from 'sharp';

export const readerBaselineFixtureDefinition = {
  epubChapterCount: 120,
  epubImageBytes: 256 * 1024,
  epubImageCount: 32,
  epubParagraphCountPerChapter: 48,
  mangaPageCountPerVolume: 24,
  mangaVolumeCount: 20,
} as const;

export interface ReaderBaselineFixtureFiles {
  epub: {
    filePath: string;
    fileSize: number;
  };
  mangaVolumes: Array<{
    filePath: string;
    fileSize: number;
    volumeNumber: number;
  }>;
}

export async function createReaderBaselineFixtureFiles(rootDirectoryPath: string): Promise<ReaderBaselineFixtureFiles> {
  const uploadsDirectoryPath = path.join(rootDirectoryPath, 'library', 'uploads');
  const epubFilePath = path.join(uploadsDirectoryPath, 'reader-baseline.epub');

  await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});
  await writeLargeEpub(epubFilePath);
  const mangaPageBuffer = await createMangaPageBuffer();

  const mangaVolumes = await Promise.all(
    Array.from({length: readerBaselineFixtureDefinition.mangaVolumeCount}, async (_value, index) => {
      const volumeNumber = index + 1;
      const filePath = path.join(
        uploadsDirectoryPath,
        `Reader Baseline Vol ${String(volumeNumber).padStart(2, '0')}.cbz`,
      );

      await writeMangaArchive(filePath, mangaPageBuffer);

      return {
        filePath,
        fileSize: (await fs.promises.stat(filePath)).size,
        volumeNumber,
      };
    }),
  );

  return {
    epub: {
      filePath: epubFilePath,
      fileSize: (await fs.promises.stat(epubFilePath)).size,
    },
    mangaVolumes,
  };
}

async function writeLargeEpub(filePath: string) {
  const zip = new JSZip();
  const chapterIndexes = Array.from({length: readerBaselineFixtureDefinition.epubChapterCount}, (_value, index) => index);
  const imageIndexes = Array.from({length: readerBaselineFixtureDefinition.epubImageCount}, (_value, index) => index);

  zip.file('mimetype', 'application/epub+zip', {compression: 'STORE'});
  zip.file('META-INF/container.xml', `
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles>
        <rootfile full-path="content.opf" media-type="application/oebps-package+xml"/>
      </rootfiles>
    </container>
  `);
  zip.file('nav.xhtml', buildNavigationDocument(chapterIndexes));
  zip.file('content.opf', buildPackageDocument(chapterIndexes, imageIndexes));

  for (const chapterIndex of chapterIndexes) {
    zip.file(`chapters/chapter-${chapterIndex}.xhtml`, buildChapterDocument(chapterIndex));
  }

  for (const imageIndex of imageIndexes) {
    zip.file(
      `images/illustration-${imageIndex}.jpg`,
      createDeterministicBuffer(readerBaselineFixtureDefinition.epubImageBytes, imageIndex + 1),
    );
  }

  await fs.promises.writeFile(filePath, await zip.generateAsync({
    compression: 'DEFLATE',
    compressionOptions: {level: 6},
    type: 'nodebuffer',
  }));
}

function buildNavigationDocument(chapterIndexes: number[]) {
  return `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <body>
        <nav epub:type="toc">
          <ol>
            ${chapterIndexes.map((index) => (
              `<li><a href="chapters/chapter-${index}.xhtml">Chapter ${index + 1}</a></li>`
            )).join('')}
          </ol>
        </nav>
      </body>
    </html>
  `;
}

function buildPackageDocument(chapterIndexes: number[], imageIndexes: number[]) {
  return `
    <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
      <metadata><dc:title>Reader Performance Baseline</dc:title></metadata>
      <manifest>
        <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
        ${chapterIndexes.map((index) => (
          `<item id="chapter-${index}" href="chapters/chapter-${index}.xhtml" media-type="application/xhtml+xml"/>`
        )).join('')}
        ${imageIndexes.map((index) => (
          `<item id="image-${index}" href="images/illustration-${index}.jpg" media-type="image/jpeg"/>`
        )).join('')}
      </manifest>
      <spine>
        ${chapterIndexes.map((index) => `<itemref idref="chapter-${index}"/>`).join('')}
      </spine>
    </package>
  `;
}

function buildChapterDocument(chapterIndex: number) {
  const paragraphText = `Chapter ${chapterIndex + 1} baseline paragraph ` + 'reader content '.repeat(24);
  const paragraphs = Array.from(
    {length: readerBaselineFixtureDefinition.epubParagraphCountPerChapter},
    (_value, paragraphIndex) => `<p>${paragraphText}${paragraphIndex + 1}.</p>`,
  ).join('');
  const imageIndex = chapterIndex % readerBaselineFixtureDefinition.epubImageCount;

  return `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Chapter ${chapterIndex + 1}</title></head>
      <body>
        <h1>Chapter ${chapterIndex + 1}</h1>
        ${paragraphs}
        <p><img src="../images/illustration-${imageIndex}.jpg" alt="Illustration ${imageIndex + 1}"/></p>
      </body>
    </html>
  `;
}

async function writeMangaArchive(filePath: string, mangaPageBuffer: Buffer) {
  const zip = new JSZip();

  for (let pageIndex = 0; pageIndex < readerBaselineFixtureDefinition.mangaPageCountPerVolume; pageIndex += 1) {
    zip.file(
      `${String(pageIndex + 1).padStart(3, '0')}.png`,
      mangaPageBuffer,
    );
  }

  await fs.promises.writeFile(filePath, await zip.generateAsync({type: 'nodebuffer'}));
}

function createMangaPageBuffer() {
  const width = 100;
  const height = 140;
  const pixels = createDeterministicBuffer(width * height * 3, 991);

  return sharp(pixels, {
    raw: {
      channels: 3,
      height,
      width,
    },
  }).png({compressionLevel: 0}).toBuffer();
}

function createDeterministicBuffer(length: number, seed: number) {
  const buffer = Buffer.allocUnsafe(length);
  let offset = 0;
  let blockIndex = 0;

  while (offset < length) {
    const block = createHash('sha256').update(`${seed}:${blockIndex}`).digest();
    const copiedBytes = block.copy(buffer, offset, 0, Math.min(block.length, length - offset));

    offset += copiedBytes;
    blockIndex += 1;
  }

  return buffer;
}
