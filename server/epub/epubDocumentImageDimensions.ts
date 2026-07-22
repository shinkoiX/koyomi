import path from 'node:path';

import * as cheerio from 'cheerio';
import type JSZip from 'jszip';
import sharp from 'sharp';

import {
  resolveZipHref,
  stripFragment,
} from './epubXmlUtils.js';

interface EpubImageDimensions {
  height: number;
  width: number;
}

export function createEpubDocumentImageDimensionResolver(zip: JSZip) {
  const dimensionCache = new Map<string, Promise<EpubImageDimensions | null>>();

  return async (documentPath: string, source: string) => {
    const document = cheerio.load(source, {
      xml: {
        decodeEntities: false,
        xmlMode: true,
      },
    });

    for (const element of document('img, image').toArray()) {
      const selectedElement = document(element);
      const reference = selectedElement.attr('src')
        ?? selectedElement.attr('href')
        ?? selectedElement.attr('xlink:href');
      const imagePath = reference
        ? resolveLocalImagePath(documentPath, reference)
        : null;

      if (!imagePath) {
        continue;
      }

      const dimensions = await readImageDimensions(zip, imagePath, dimensionCache);

      if (!dimensions) {
        continue;
      }

      selectedElement.attr('width', String(dimensions.width));
      selectedElement.attr('height', String(dimensions.height));
    }

    return document.xml();
  };
}

function readImageDimensions(
  zip: JSZip,
  imagePath: string,
  dimensionCache: Map<string, Promise<EpubImageDimensions | null>>,
) {
  const cachedDimensions = dimensionCache.get(imagePath);

  if (cachedDimensions !== undefined) {
    return cachedDimensions;
  }

  const dimensionPromise = (async () => {
    const imageFile = zip.file(imagePath);

    if (!imageFile) {
      return null;
    }

    try {
      const metadata = await sharp(await imageFile.async('nodebuffer')).metadata();
      const width = metadata.autoOrient.width;
      const height = metadata.autoOrient.height;

      return width > 0 && height > 0 ? {height, width} : null;
    } catch {
      return null;
    }
  })();

  dimensionCache.set(imagePath, dimensionPromise);
  return dimensionPromise;
}

function resolveLocalImagePath(documentPath: string, reference: string) {
  const normalizedReference = stripFragment(reference).replace(/\?.*$/, '').trim();

  if (!normalizedReference || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(normalizedReference)) {
    return null;
  }

  try {
    return resolveZipHref(path.posix.dirname(documentPath), normalizedReference);
  } catch {
    return null;
  }
}
