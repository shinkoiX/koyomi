import fs from 'node:fs';
import path from 'node:path';

import * as cheerio from 'cheerio';
import JSZip from 'jszip';

import {
  asArray,
  findPackageDocumentPath,
  getRecord,
  normalizeZipPath,
  parseXmlRecord,
  readZipText,
  resolveZipHref,
  stripFragment,
} from '../../epub/epubXmlUtils.js';
import {buildTocEntries, mapManifestItem} from '../../epub/epubTocParser.js';
import {readEpubSeries} from '../../epub/epubSeries.js';
import type {XmlRecord} from '../../epub/epubReaderTypes.js';
import type {ScannedBookMetadata} from '../../scanning/scannedBookMetadata.js';
import {isMangaImagePath, type MangaPageEntry, type MangaVolumeSource} from '../mangaSourceTypes.js';
import {getZipMangaPageEntries} from './zipMangaSource.js';

export async function openEpubMangaSource(filePath: string): Promise<MangaVolumeSource> {
  const zip = await JSZip.loadAsync(await fs.promises.readFile(filePath));
  return createEpubMangaSource(zip);
}

export async function createEpubMangaSource(zip: JSZip): Promise<MangaVolumeSource> {
  try {
    const opfPath = await findPackageDocumentPath(zip);
    const opfDocument = await readZipText(zip, opfPath);
    const opf = parseXmlRecord(opfDocument);
    const packageDocument = getRecord(opf.package);

    if (!packageDocument) {
      return {pages: getZipMangaPageEntries(zip)};
    }

    const opfDirectoryPath = path.posix.dirname(opfPath);
    const manifestItems = asArray(getRecord(packageDocument.manifest)?.item)
      .map(getRecord)
      .filter((item): item is XmlRecord => item !== null);
    const manifestById = new Map<string, XmlRecord>();

    for (const item of manifestItems) {
      if (typeof item.id === 'string' && item.id) {
        manifestById.set(item.id, item);
      }
    }

    const spineItems = asArray(getRecord(packageDocument.spine)?.itemref)
      .map(getRecord)
      .filter((item): item is XmlRecord => item !== null);
    const {pages: spinePages, targets} = await collectSpineImagePages(zip, opfDirectoryPath, manifestById, spineItems);
    const pages = spinePages.length > 0 ? spinePages : getZipMangaPageEntries(zip);
    const metadata = extractOpfMetadata(getRecord(packageDocument.metadata) ?? {});

    const toc = await buildTocEntries(zip, opfDirectoryPath, manifestItems.map(mapManifestItem), getRecord(packageDocument.spine));
    const entries = toc.flatMap(({path, fragment, title, isMajorTitle}) => {
      const index = targets.get(fragment ? path + '#' + fragment : path);
      if (index === undefined || isMajorTitle || /^(?:表[紙纸]|目[次录錄](?:ページ)?|本[文篇]|奥付|版权页|封面|cover|contents|table of contents|body|colophon|copyright)$/iu.test(title.trim())) return [];
      return [{title, index}];
    }).sort((a, b) => a.index - b.index);
    metadata.embedded = {
      series: readEpubSeries(getRecord(packageDocument.metadata) ?? {}),
      targets: Object.fromEntries(targets),
      entries: entries.filter((entry, i) => entry.index !== entries[i - 1]?.index),
    };
    return {metadata, pages};
  } catch {
    return {pages: getZipMangaPageEntries(zip)};
  }
}

async function collectSpineImagePages(
  zip: JSZip,
  opfDirectoryPath: string,
  manifestById: Map<string, XmlRecord>,
  spineItems: XmlRecord[],
) {
  const pages: MangaPageEntry[] = [];
  const targets = new Map<string, number>();

  const pushImagePath = (zipPath: string) => {
    const normalizedPath = normalizeZipPath(zipPath);

    if (targets.has(normalizedPath)) return targets.get(normalizedPath);
    if (!isMangaImagePath(normalizedPath)) {
      return;
    }

    const zipEntry = zip.file(normalizedPath);

    if (!zipEntry || zipEntry.dir) {
      return;
    }

    targets.set(normalizedPath, pages.length);
    pages.push({
      extension: path.posix.extname(normalizedPath).toLowerCase(),
      name: normalizedPath,
      readBuffer: () => zipEntry.async('nodebuffer'),
    });
    return pages.length - 1;
  };

  for (const spineItem of spineItems) {
    const itemIdRef = typeof spineItem.idref === 'string' ? spineItem.idref : '';
    const manifestItem = manifestById.get(itemIdRef);

    if (!manifestItem || typeof manifestItem.href !== 'string') {
      continue;
    }

    const itemPath = stripFragment(resolveZipHref(opfDirectoryPath, manifestItem.href));
    const mediaType = typeof manifestItem['media-type'] === 'string'
      ? manifestItem['media-type'].toLowerCase()
      : '';

    if (mediaType.startsWith('image/') || isMangaImagePath(itemPath)) {
      pushImagePath(itemPath);
      continue;
    }

    const zipEntry = zip.file(itemPath);

    if (!zipEntry || zipEntry.dir) {
      continue;
    }

    const markup = await zipEntry.async('text');
    const documentDirectoryPath = path.posix.dirname(itemPath);

    for (const {reference, ids} of extractMarkupImageReferences(markup)) {
      const resolvedImagePath = resolveLocalReference(documentDirectoryPath, reference);

      if (resolvedImagePath) {
        const index = pushImagePath(resolvedImagePath);
        if (index === undefined) continue;
        if (!targets.has(itemPath)) targets.set(itemPath, index);
        for (const id of ids) {
          const key = itemPath + '#' + id;
          if (!targets.has(key)) targets.set(key, index);
        }
      }
    }
  }

  return {pages, targets};
}

function extractMarkupImageReferences(markup: string) {
  const references: {reference: string; ids: string[]}[] = [];
  const document = cheerio.load(markup, {
    xml: {
      decodeEntities: true,
      xmlMode: true,
    },
  });

  const ids: string[] = [];
  for (const element of document('[id], img, image').toArray()) {
    const selectedElement = document(element);
    const id = selectedElement.attr('id');
    if (id) ids.push(id);
    if (!selectedElement.is('img, image')) continue;
    const reference = selectedElement.attr('src')
      ?? selectedElement.attr('href')
      ?? selectedElement.attr('xlink:href');

    if (reference) {
      references.push({reference, ids: ids.splice(0)});
    }
  }

  return references;
}

function resolveLocalReference(documentDirectoryPath: string, reference: string) {
  const cleaned = stripFragment(reference).replace(/\?.*$/, '').trim();

  if (!cleaned || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(cleaned)) {
    return null;
  }

  try {
    return resolveZipHref(documentDirectoryPath, cleaned);
  } catch {
    return null;
  }
}

function extractOpfMetadata(metadata: XmlRecord): Partial<ScannedBookMetadata> {
  const title = readFirstText(metadata['dc:title']);
  const author = readJoinedText(metadata['dc:creator']);
  const description = readFirstText(metadata['dc:description']);
  const publisher = readFirstText(metadata['dc:publisher']);
  const language = readFirstText(metadata['dc:language']);
  const publishedAt = readFirstText(metadata['dc:date']);
  const subjects = readTextList(metadata['dc:subject']);
  const isbn = readIsbn(metadata['dc:identifier']);

  return {
    ...(author ? {author} : {}),
    ...(description ? {description} : {}),
    ...(isbn ? {isbn} : {}),
    ...(language ? {language} : {}),
    ...(publishedAt ? {publishedAt} : {}),
    ...(publisher ? {publisher} : {}),
    ...(subjects.length > 0 ? {subjects} : {}),
    ...(title ? {title} : {}),
  };
}

function readFirstText(value: unknown) {
  return readTextList(value)[0] ?? '';
}

function readJoinedText(value: unknown) {
  return readTextList(value).join(', ');
}

function readTextList(value: unknown) {
  const values: string[] = [];

  for (const entry of asArray(value)) {
    const text = extractTextValue(entry);

    if (text && !values.includes(text)) {
      values.push(text);
    }
  }

  return values;
}

function readIsbn(value: unknown) {
  for (const entry of asArray(value)) {
    const rawText = extractTextValue(entry);
    const cleaned = rawText.replace(/^urn:isbn:/i, '').replace(/[^0-9Xx]/g, '').toUpperCase();

    if (cleaned.length === 10 || cleaned.length === 13) {
      return cleaned;
    }
  }

  return '';
}

function extractTextValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  const record = getRecord(value);

  if (record && (typeof record['#text'] === 'string' || typeof record['#text'] === 'number')) {
    return String(record['#text']).trim();
  }

  return '';
}
