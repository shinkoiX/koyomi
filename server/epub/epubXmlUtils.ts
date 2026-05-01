import path from 'node:path';

import {XMLParser} from 'fast-xml-parser';
import type JSZip from 'jszip';

import {ReaderBookUnavailableError} from '../readerErrors.js';
import type {XmlRecord} from './epubReaderTypes.js';

const xmlParser = new XMLParser({
  attributeNamePrefix: '',
  ignoreAttributes: false,
  textNodeName: '#text',
  trimValues: true,
});

export function parseXmlRecord(xml: string) {
  return getRecord(xmlParser.parse(xml)) ?? {};
}

export function getRecord(value: unknown): XmlRecord | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as XmlRecord;
  }

  return null;
}

export function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }

  return value === undefined || value === null ? [] : [value];
}

export function readElementText(value: unknown): string {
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

export async function findPackageDocumentPath(zip: JSZip) {
  const containerDocument = await readZipText(zip, 'META-INF/container.xml');
  const container = parseXmlRecord(containerDocument);
  const rootfiles = getRecord(getRecord(container.container)?.rootfiles);
  const rootfile = asArray(rootfiles?.rootfile)
    .map(getRecord)
    .find((entry) => typeof entry?.['full-path'] === 'string');

  if (!rootfile || typeof rootfile['full-path'] !== 'string') {
    throw new ReaderBookUnavailableError('EPUB container does not declare a package document.');
  }

  return normalizeZipPath(rootfile['full-path']);
}

export async function readZipText(zip: JSZip, zipPath: string) {
  const normalizedPath = normalizeZipPath(zipPath);
  const file = zip.file(normalizedPath);

  if (!file) {
    throw new ReaderBookUnavailableError(`EPUB entry not found: ${normalizedPath}`);
  }

  return file.async('text');
}

export function resolveZipHref(basePath: string, href: string) {
  return normalizeZipPath(path.posix.join(basePath === '.' ? '' : basePath, safeDecodeUri(href)));
}

export function normalizeZipPath(zipPath: string) {
  const normalizedPath = path.posix.normalize(zipPath).replace(/^\/+/, '').replace(/^\.\//, '');

  if (normalizedPath === '..' || normalizedPath.startsWith('../')) {
    throw new ReaderBookUnavailableError(`Unsafe EPUB entry path: ${zipPath}`);
  }

  return normalizedPath;
}

export function safeDecodeUri(value: string) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

export function safeDecodeUriComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function stripFragment(value: string) {
  return value.replace(/#.*$/, '');
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlAttribute(value: string) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

export function stripMarkupToText(value: string) {
  return decodeHtmlEntities(value.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.length > 0) {
      return value;
    }
  }

  return null;
}

function decodeHtmlEntities(value: string) {
  const namedEntities: Record<string, string> = {
    amp: '&',
    apos: '\'',
    gt: '>',
    hellip: '...',
    lt: '<',
    mdash: '-',
    nbsp: ' ',
    ndash: '-',
    quot: '"',
  };

  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    }

    if (entity.startsWith('#')) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    }

    return namedEntities[entity] ?? '';
  });
}
