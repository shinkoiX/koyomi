import {XMLParser} from 'fast-xml-parser';
import type JSZip from 'jszip';

import {normalizeEpubPath} from './epubPath';

export type EpubXmlRecord = Record<string, unknown>;
export type OrderedEpubXmlNode = Record<string, unknown>;

const xmlParser = new XMLParser({
  attributeNamePrefix: '',
  ignoreAttributes: false,
  textNodeName: '#text',
  trimValues: true,
});

export function parseEpubXml(source: string) {
  return getEpubXmlRecord(xmlParser.parse(source)) ?? {};
}

export function getEpubXmlRecord(value: unknown): EpubXmlRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as EpubXmlRecord
    : null;
}

export function asEpubArray(value: unknown): unknown[] {
  return Array.isArray(value)
    ? value
    : value === undefined || value === null
      ? []
      : [value];
}

export function readEpubXmlText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  const record = getEpubXmlRecord(value);
  const text = record?.['#text'];
  return typeof text === 'string' || typeof text === 'number'
    ? String(text).trim()
    : '';
}

export function readEpubXmlNodeText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  const record = getEpubXmlRecord(value);

  if (!record) {
    return '';
  }

  const parts: string[] = [];

  for (const [key, child] of Object.entries(record)) {
    if (key.startsWith('@_') || ['href', 'id', 'class', 'type', 'epub:type'].includes(key)) {
      continue;
    }

    for (const childValue of asEpubArray(child)) {
      const text = readEpubXmlNodeText(childValue);

      if (text) {
        parts.push(text);
      }
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export async function readEpubZipText(zip: JSZip, filePath: string) {
  const normalizedPath = normalizeEpubPath(filePath);
  const file = zip.file(normalizedPath);

  if (!file) {
    throw new Error(`EPUB entry not found: ${normalizedPath}`);
  }

  return file.async('text');
}
