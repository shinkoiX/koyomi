import path from 'node:path';

import type JSZip from 'jszip';

import type {ManifestItem, TocEntry, XmlRecord} from './epubReaderTypes.js';
import {
  asArray,
  getRecord,
  parseXmlRecord,
  readElementText,
  readZipText,
  resolveZipHref,
  stripFragment,
  stripMarkupToText,
} from './epubXmlUtils.js';

export async function buildTocEntries(
  zip: JSZip,
  opfDirectoryPath: string,
  manifestItems: ManifestItem[],
  spine: XmlRecord | null,
) {
  const navEntries: TocEntry[] = [];
  const navItem = manifestItems.find((item) => item.properties.includes('nav'));

  if (navItem) {
    try {
      const navPath = resolveZipHref(opfDirectoryPath, navItem.href);
      const navDocument = await readZipText(zip, navPath);

      navEntries.push(...parseNavEntries(navDocument, navPath));
    } catch {
      // Ignore malformed navigation documents and fall back to chapter titles.
    }
  }

  if (navEntries.length > 0) {
    return navEntries;
  }

  const ncxId = typeof spine?.toc === 'string' ? spine.toc : '';
  const ncxItem = (ncxId ? manifestItems.find((item) => item.id === ncxId) : null)
    ?? manifestItems.find((item) => item.mediaType === 'application/x-dtbncx+xml');
  const ncxEntries: TocEntry[] = [];

  if (ncxItem) {
    try {
      const ncxPath = resolveZipHref(opfDirectoryPath, ncxItem.href);
      const ncxDocument = await readZipText(zip, ncxPath);

      ncxEntries.push(...parseNcxEntries(ncxDocument, ncxPath));
    } catch {
      // Ignore malformed NCX documents and fall back to chapter titles.
    }
  }

  return ncxEntries;
}

export function mapManifestItem(item: XmlRecord): ManifestItem {
  return {
    href: typeof item.href === 'string' ? item.href : '',
    id: typeof item.id === 'string' ? item.id : '',
    mediaType: typeof item['media-type'] === 'string' ? item['media-type'] : '',
    properties: typeof item.properties === 'string'
      ? item.properties.split(/\s+/).filter(Boolean)
      : [],
  };
}

export function isReadableDocument(mediaType: string) {
  return mediaType === 'application/xhtml+xml' || mediaType === 'text/html' || mediaType === '';
}

function parseNavEntries(markup: string, navPath: string) {
  const entries: TocEntry[] = [];
  const tocSections = [...markup.matchAll(/<nav\b[^>]*(?:epub:type|type)\s*=\s*(['"])toc\1[^>]*>([\s\S]*?)<\/nav>/gi)];
  const anchorPattern = /<a\b[^>]*href\s*=\s*(['"])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;

  for (const section of tocSections) {
    const tocMarkup = section[2] ?? '';

    for (const match of tocMarkup.matchAll(anchorPattern)) {
      const href = match[2]?.trim();
      const title = stripMarkupToText(match[3] ?? '');

      if (!href || !title) {
        continue;
      }

      entries.push({
        path: stripFragment(resolveZipHref(path.posix.dirname(navPath), href)),
        title,
      });
    }
  }

  return dedupeTocEntries(entries);
}

function parseNcxEntries(markup: string, ncxPath: string) {
  const document = parseXmlRecord(markup);
  const ncx = getRecord(document.ncx) ?? getRecord(document);
  const entries: TocEntry[] = [];
  const navMap = getRecord(ncx?.navMap);

  collectNcxEntries(asArray(navMap?.navPoint), path.posix.dirname(ncxPath), entries);
  return dedupeTocEntries(entries);
}

function collectNcxEntries(points: unknown[], basePath: string, entries: TocEntry[]) {
  for (const point of points) {
    const navPoint = getRecord(point);

    if (!navPoint) {
      continue;
    }

    const content = getRecord(navPoint.content);
    const title = readNavLabelText(navPoint.navLabel);

    if (typeof content?.src === 'string' && title) {
      entries.push({
        path: stripFragment(resolveZipHref(basePath, content.src)),
        title,
      });
    }

    collectNcxEntries(asArray(navPoint.navPoint), basePath, entries);
  }
}

function dedupeTocEntries(entries: TocEntry[]) {
  const seenPaths = new Set<string>();

  return entries.filter((entry) => {
    if (seenPaths.has(entry.path)) {
      return false;
    }

    seenPaths.add(entry.path);
    return true;
  });
}

function readNavLabelText(value: unknown): string {
  const record = getRecord(value);

  if (!record) {
    return '';
  }

  const directText = readElementText(record.text);

  if (directText) {
    return directText;
  }

  return stripMarkupToText(String(record['#text'] ?? ''));
}
