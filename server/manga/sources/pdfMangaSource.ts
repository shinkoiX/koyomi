import fs from 'node:fs';

import * as mupdf from 'mupdf';

import type {ScannedBookMetadata} from '../../scanning/scannedBookMetadata.js';
import type {MangaPageEntry, MangaVolumeSource} from '../mangaSourceTypes.js';

const defaultPdfRenderScale = 2;
const maxPdfRenderEdgePx = 2400;

export async function openPdfMangaSource(filePath: string): Promise<MangaVolumeSource> {
  const fileBuffer = await fs.promises.readFile(filePath);
  const document = mupdf.Document.openDocument(fileBuffer, 'application/pdf');
  const pageCount = document.countPages();

  if (pageCount <= 0) {
    document.destroy();
    throw new Error('Manga PDF does not contain readable pages.');
  }

  const metadata = readPdfMetadata(document);
  const pages: MangaPageEntry[] = [];
  let isReleased = false;

  try {
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      const page = document.loadPage(pageIndex);

      try {
        const [x0, y0, x1, y1] = page.getBounds();
        const rawWidth = Math.max(1, x1 - x0);
        const rawHeight = Math.max(1, y1 - y0);
        const scale = computePdfRenderScale(rawWidth, rawHeight);
        const width = Math.max(1, Math.round(rawWidth * scale));
        const height = Math.max(1, Math.round(rawHeight * scale));

        pages.push({
          extension: '.png',
          height,
          name: `page-${String(pageIndex + 1).padStart(4, '0')}.png`,
          readBuffer: async () => {
            if (isReleased) {
              return renderSinglePdfPageFromFile(filePath, pageIndex, scale);
            }

            return renderPdfPage(document, pageIndex, scale);
          },
          width,
        });
      } finally {
        page.destroy();
      }
    }
  } catch (error) {
    document.destroy();
    throw error;
  }

  return {
    metadata,
    pages,
    release: () => {
      if (!isReleased) {
        isReleased = true;
        document.destroy();
      }
    },
  };
}

function computePdfRenderScale(rawWidth: number, rawHeight: number) {
  const longestEdge = Math.max(rawWidth, rawHeight, 1);
  return Math.min(defaultPdfRenderScale, maxPdfRenderEdgePx / longestEdge);
}

function renderPdfPage(document: mupdf.Document, pageIndex: number, scale: number) {
  const page = document.loadPage(pageIndex);
  let pixmap: mupdf.Pixmap | null = null;

  try {
    pixmap = page.toPixmap(
      mupdf.Matrix.scale(scale, scale),
      mupdf.ColorSpace.DeviceRGB,
      false,
      true,
    );
    return Buffer.from(pixmap.asPNG());
  } finally {
    pixmap?.destroy();
    page.destroy();
  }
}

async function renderSinglePdfPageFromFile(filePath: string, pageIndex: number, scale: number) {
  const fileBuffer = await fs.promises.readFile(filePath);
  const document = mupdf.Document.openDocument(fileBuffer, 'application/pdf');

  try {
    return renderPdfPage(document, pageIndex, scale);
  } finally {
    document.destroy();
  }
}

function readPdfMetadata(document: mupdf.Document): Partial<ScannedBookMetadata> {
  const title = (document.getMetaData(mupdf.Document.META_INFO_TITLE) ?? '').trim();
  const author = (document.getMetaData(mupdf.Document.META_INFO_AUTHOR) ?? '').trim();

  return {
    ...(author ? {author} : {}),
    ...(title ? {title} : {}),
  };
}
