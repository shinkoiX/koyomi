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
  stripMarkupToText,
  safeDecodeUri,
  safeDecodeUriComponent,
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
  const document = parseXmlRecord(markup);
  const navSections = collectTocNavSections(document);

  for (const section of navSections) {
    collectNavListEntries(asArray(section.ol), navPath, null, entries);
  }

  return dedupeTocEntries(entries);
}

function collectTocNavSections(value: unknown): XmlRecord[] {
  const record = getRecord(value);

  if (!record) {
    return [];
  }

  const matches: XmlRecord[] = [];
  const navType = typeof record['epub:type'] === 'string' ? record['epub:type'] : record.type;

  if (typeof navType === 'string' && navType.split(/\s+/).includes('toc')) {
    matches.push(record);
  }

  for (const child of Object.values(record)) {
    if (typeof child === 'string' || typeof child === 'number') {
      continue;
    }

    for (const childValue of asArray(child)) {
      matches.push(...collectTocNavSections(childValue));
    }
  }

  return matches;
}

function collectNavListEntries(
  lists: unknown[],
  navigationPath: string,
  majorTitle: string | null,
  entries: TocEntry[],
) {
  for (const list of lists) {
    const listRecord = getRecord(list);

    if (!listRecord) {
      continue;
    }

    for (const listItem of asArray(listRecord.li)) {
      collectNavListItemEntries(listItem, navigationPath, majorTitle, entries);
    }
  }
}

function collectNavListItemEntries(
  value: unknown,
  navigationPath: string,
  majorTitle: string | null,
  entries: TocEntry[],
) {
  const listItem = getRecord(value);

  if (!listItem) {
    return;
  }

  const anchor = asArray(listItem.a).map(getRecord).find((entry) => entry !== null) ?? null;
  const title = readHtmlNodeText(anchor);
  const href = typeof anchor?.href === 'string' ? anchor.href.trim() : '';
  const childLists = asArray(listItem.ol);
  const isMajorTitle = childLists.length > 0;
  const childMajorTitle = childLists.length > 0 && title ? title : majorTitle;

  if (href && title) {
    const target = resolveTocTarget(navigationPath, href);

    entries.push({
      fragment: target.fragment,
      isMajorTitle: isMajorTitle || undefined,
      majorTitle: majorTitle ?? undefined,
      path: target.path,
      title,
    });
  }

  collectNavListEntries(childLists, navigationPath, childMajorTitle, entries);
}

function parseNcxEntries(markup: string, ncxPath: string) {
  const document = parseXmlRecord(markup);
  const ncx = getRecord(document.ncx) ?? getRecord(document);
  const entries: TocEntry[] = [];
  const navMap = getRecord(ncx?.navMap);

  collectNcxEntries(asArray(navMap?.navPoint), ncxPath, entries);
  return dedupeTocEntries(entries);
}

function collectNcxEntries(points: unknown[], navigationPath: string, entries: TocEntry[]) {
  for (const point of points) {
    collectNcxEntry(point, navigationPath, null, entries);
  }
}

function collectNcxEntry(point: unknown, navigationPath: string, majorTitle: string | null, entries: TocEntry[]) {
  const navPoint = getRecord(point);

  if (!navPoint) {
    return;
  }

  const content = getRecord(navPoint.content);
  const title = readNavLabelText(navPoint.navLabel);
  const childPoints = asArray(navPoint.navPoint);
  const isMajorTitle = childPoints.length > 0;
  const childMajorTitle = childPoints.length > 0 && title ? title : majorTitle;

  if (typeof content?.src === 'string' && title) {
    const target = resolveTocTarget(navigationPath, content.src);

    entries.push({
      fragment: target.fragment,
      isMajorTitle: isMajorTitle || undefined,
      majorTitle: majorTitle ?? undefined,
      path: target.path,
      title,
    });
  }

  for (const childPoint of childPoints) {
    collectNcxEntry(childPoint, navigationPath, childMajorTitle, entries);
  }
}

function readHtmlNodeText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  const record = getRecord(value);

  if (!record) {
    return '';
  }

  const parts: string[] = [];

  for (const [key, child] of Object.entries(record)) {
    if (key === 'href' || key === 'id' || key === 'class' || key === 'epub:type' || key === 'type') {
      continue;
    }

    for (const childValue of asArray(child)) {
      const childText = readHtmlNodeText(childValue);

      if (childText) {
        parts.push(childText);
      }
    }
  }

  return stripMarkupToText(parts.join(' '));
}

function dedupeTocEntries(entries: TocEntry[]) {
  const entryByTarget = new Map<string, TocEntry>();

  for (const entry of entries) {
    const targetKey = `${entry.path}#${entry.fragment ?? ''}`;
    const existingEntry = entryByTarget.get(targetKey);

    if (!existingEntry || existingEntry.isMajorTitle && !entry.isMajorTitle) {
      entryByTarget.set(targetKey, entry);
    }
  }

  return Array.from(entryByTarget.values());
}

function resolveTocTarget(navigationPath: string, href: string) {
  const [hrefPath = '', ...fragmentParts] = safeDecodeUri(href).split('#');
  const fragment = safeDecodeUriComponent(fragmentParts.join('#'));

  return {
    fragment: fragment || undefined,
    path: hrefPath
      ? resolveZipHref(path.posix.dirname(navigationPath), hrefPath)
      : navigationPath,
  };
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
