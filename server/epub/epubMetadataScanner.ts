import fs from 'node:fs';
import path from 'node:path';

import {XMLParser} from 'fast-xml-parser';
import JSZip from 'jszip';
import type {Logger} from 'pino';

import {coverAssetsDirectoryPath, coverAssetsPublicPath} from '../dataPaths.js';
import {createLogger} from '../logger.js';
import {readEpubSeries} from './epubSeries.js';
import {writeCoverAssets} from './coverAssetProcessor.js';

export interface EpubBookMetadata {
  embedded?: import('../metadata/companionTypes.js').EmbeddedNavigation;
  title: string;
  author: string;
  cover: string;
  coverThumbnail: string;
  description: string;
  publisher: string;
  language: string;
  publishedAt: string;
  isbn: string;
  serialUrl: string;
  serialStartedAt: string;
  serialUpdatedAt: string;
  subjects: string[];
}

export interface ScanEpubMetadataInput {
  filePath: string;
  fallbackTitle: string;
  contentFingerprint: string;
  coverDirectoryPath?: string;
  coverPublicBasePath?: string;
  logger?: Logger;
}

const xmlParser = new XMLParser({
  attributeNamePrefix: '',
  ignoreAttributes: false,
  textNodeName: '#text',
  trimValues: true,
});
const metadataLogger = createLogger({component: 'epubMetadataScanner'});

export async function scanEpubMetadata(input: ScanEpubMetadataInput): Promise<EpubBookMetadata> {
  const logger = input.logger ?? metadataLogger;
  const epubBuffer = await fs.promises.readFile(input.filePath);
  const zip = await JSZip.loadAsync(epubBuffer);
  const opfPath = await findPackageDocumentPath(zip);
  const opfDocument = await readZipText(zip, opfPath);
  const opf = parseXmlRecord(opfDocument);
  const packageDocument = getRecord(opf.package);

  if (!packageDocument) {
    throw new Error('EPUB package document is invalid.');
  }

  const metadata = getRecord(packageDocument.metadata) ?? {};

  const coverAssets = await extractCover({
    contentFingerprint: input.contentFingerprint,
    coverDirectoryPath: input.coverDirectoryPath ?? coverAssetsDirectoryPath,
    coverPublicBasePath: input.coverPublicBasePath ?? coverAssetsPublicPath,
    opfDirectoryPath: path.posix.dirname(opfPath),
    packageDocument,
    metadata,
    zip,
    logger,
  });

  return {
    embedded: {series: readEpubSeries(metadata)},
    author: readJoinedMetadata(metadata['dc:creator']),
    cover: coverAssets.cover,
    coverThumbnail: coverAssets.coverThumbnail,
    description: readFirstMetadataText(metadata['dc:description']),
    isbn: readIsbn(metadata['dc:identifier']),
    language: readFirstMetadataText(metadata['dc:language']),
    publishedAt: readFirstMetadataText(metadata['dc:date']),
    publisher: readFirstMetadataText(metadata['dc:publisher']),
    serialStartedAt: readNamedMetaContent(metadata, 'StartedAt'),
    serialUpdatedAt: readNamedMetaContent(metadata, 'UpdatedAt'),
    serialUrl: readSerialUrl(metadata),
    subjects: readMetadataList(metadata['dc:subject']),
    title: readFirstMetadataText(metadata['dc:title']) || input.fallbackTitle,
  };
}

async function findPackageDocumentPath(zip: JSZip) {
  const containerDocument = await readZipText(zip, 'META-INF/container.xml');
  const container = parseXmlRecord(containerDocument);
  const rootfiles = getRecord(getRecord(container.container)?.rootfiles);
  const rootfile = asArray(rootfiles?.rootfile)
    .map(getRecord)
    .find((entry) => typeof entry?.['full-path'] === 'string');

  if (!rootfile || typeof rootfile['full-path'] !== 'string') {
    throw new Error('EPUB container does not declare an OPF package document.');
  }

  return normalizeZipPath(rootfile['full-path']);
}

async function extractCover(input: {
  zip: JSZip;
  packageDocument: XmlRecord;
  metadata: XmlRecord;
  opfDirectoryPath: string;
  contentFingerprint: string;
  coverDirectoryPath: string;
  coverPublicBasePath: string;
  logger: Logger;
}): Promise<{cover: string; coverThumbnail: string}> {
  const manifestItems = asArray(getRecord(input.packageDocument.manifest)?.item)
    .map(getRecord)
    .filter((item): item is XmlRecord => item !== null);
  const coverItem = findEpub3CoverItem(manifestItems) ?? findEpub2CoverItem(input.metadata, manifestItems);

  if (!coverItem || typeof coverItem.href !== 'string') {
    return {cover: '', coverThumbnail: ''};
  }

  const coverZipPath = resolveZipHref(input.opfDirectoryPath, coverItem.href);
  const coverFile = input.zip.file(coverZipPath);

  if (!coverFile) {
    input.logger.warn({contentFingerprint: input.contentFingerprint, coverZipPath}, 'EPUB cover asset not found in archive');
    return {cover: '', coverThumbnail: ''};
  }

  try {
    const coverBuffer = await coverFile.async('nodebuffer');
    const extension = getCoverExtension(coverItem, coverZipPath);

    return await writeCoverAssets({
      buffer: coverBuffer,
      contentFingerprint: input.contentFingerprint,
      coverDirectoryPath: input.coverDirectoryPath,
      coverPublicBasePath: input.coverPublicBasePath,
      extension,
    });
  } catch (error) {
    input.logger.warn(
      {
        contentFingerprint: input.contentFingerprint,
        coverZipPath,
        err: error,
      },
      'Failed to extract EPUB cover assets',
    );
    return {cover: '', coverThumbnail: ''};
  }
}

function findEpub3CoverItem(manifestItems: XmlRecord[]) {
  return manifestItems.find((item) => {
    if (typeof item.properties !== 'string') {
      return false;
    }

    return item.properties.split(/\s+/).includes('cover-image');
  }) ?? null;
}

function findEpub2CoverItem(metadata: XmlRecord, manifestItems: XmlRecord[]) {
  const coverMeta = asArray(metadata.meta).map(getRecord).find((meta) => {
    return meta?.name === 'cover' && typeof meta.content === 'string';
  });

  if (!coverMeta || typeof coverMeta.content !== 'string') {
    return null;
  }

  return manifestItems.find((item) => item.id === coverMeta.content) ?? null;
}

async function readZipText(zip: JSZip, zipPath: string) {
  const normalizedPath = normalizeZipPath(zipPath);
  const file = zip.file(normalizedPath);

  if (!file) {
    throw new Error(`EPUB entry not found: ${normalizedPath}`);
  }

  return file.async('text');
}

function parseXmlRecord(xml: string) {
  return getRecord(xmlParser.parse(xml)) ?? {};
}

function getRecord(value: unknown): XmlRecord | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as XmlRecord;
  }

  return null;
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }

  return value === undefined || value === null ? [] : [value];
}

function readJoinedMetadata(value: unknown) {
  return [...new Set(readMetadataList(value))].join(', ');
}

function readMetadataList(value: unknown) {
  return asArray(value)
    .map(readElementText)
    .filter((entry) => entry.length > 0);
}

function readFirstMetadataText(value: unknown) {
  return readMetadataList(value)[0] ?? '';
}

function readElementText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  const record = getRecord(value);

  if (!record) {
    return '';
  }

  if (typeof record['#text'] === 'string' || typeof record['#text'] === 'number') {
    return String(record['#text']).trim();
  }

  return '';
}

function readIsbn(value: unknown) {
  const identifiers = asArray(value);

  for (const identifier of identifiers) {
    const record = getRecord(identifier);
    const text = readElementText(identifier);
    const scheme = readIdentifierScheme(record);

    if (scheme === 'isbn') {
      return normalizeIsbn(text);
    }
  }

  for (const identifier of identifiers) {
    const candidate = normalizeIsbn(readElementText(identifier));

    if (candidate) {
      return candidate;
    }
  }

  return '';
}

function readSerialUrl(metadata: XmlRecord) {
  return (
    readFirstMetadataText(metadata['dc:source']) ||
    readNamedMetaContent(metadata, 'serialURL') ||
    readWebSerialIdentifierUrl(metadata['dc:identifier'])
  );
}

function readNamedMetaContent(metadata: XmlRecord, name: string) {
  const targetName = name.toLowerCase();
  const meta = asArray(metadata.meta).map(getRecord).find((entry) => {
    return typeof entry?.name === 'string' && entry.name.trim().toLowerCase() === targetName;
  });

  return typeof meta?.content === 'string' ? meta.content.trim() : '';
}

function readWebSerialIdentifierUrl(value: unknown) {
  for (const identifier of asArray(value)) {
    const text = readElementText(identifier);
    const kakuyomuMatch = text.match(/^kakuyomu:(\d+)$/i);

    if (kakuyomuMatch) {
      return `https://kakuyomu.jp/works/${kakuyomuMatch[1]}`;
    }

    const syosetuMatch = text.match(/^syosetu:([a-z]\d{4}[a-z]{2})$/i);

    if (syosetuMatch) {
      return `https://ncode.syosetu.com/${syosetuMatch[1].toLowerCase()}/`;
    }
  }

  return '';
}

function readIdentifierScheme(identifier: XmlRecord | null) {
  const scheme = identifier?.['opf:scheme'] ?? identifier?.scheme;

  return typeof scheme === 'string' ? scheme.trim().toLowerCase() : '';
}

function normalizeIsbn(value: string) {
  const withoutPrefix = value.replace(/^urn:isbn:/i, '').replace(/^isbn\s*:?/i, '');
  const isbn = withoutPrefix.replace(/[^0-9Xx]/g, '').toUpperCase();

  return isbn.length === 10 || isbn.length === 13 ? isbn : '';
}

function resolveZipHref(basePath: string, href: string) {
  return normalizeZipPath(path.posix.join(basePath === '.' ? '' : basePath, safeDecodeUri(href)));
}

function normalizeZipPath(zipPath: string) {
  const normalizedPath = path.posix.normalize(zipPath).replace(/^\/+/, '').replace(/^\.\//, '');

  if (normalizedPath === '..' || normalizedPath.startsWith('../')) {
    throw new Error(`Unsafe EPUB entry path: ${zipPath}`);
  }

  return normalizedPath;
}

function safeDecodeUri(value: string) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function getCoverExtension(coverItem: XmlRecord, coverZipPath: string) {
  const extension = path.posix.extname(coverZipPath).toLowerCase().replace('.', '');

  if (isSupportedImageExtension(extension)) {
    return extension === 'jpeg' ? 'jpg' : extension;
  }

  const mediaType = typeof coverItem['media-type'] === 'string' ? coverItem['media-type'].toLowerCase() : '';

  if (mediaType === 'image/png') {
    return 'png';
  }

  if (mediaType === 'image/webp') {
    return 'webp';
  }

  return 'jpg';
}

function isSupportedImageExtension(extension: string) {
  return ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension);
}

type XmlRecord = Record<string, unknown>;
