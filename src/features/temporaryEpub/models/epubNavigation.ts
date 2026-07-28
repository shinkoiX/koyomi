import type JSZip from 'jszip';

import type {BrowserEpubManifestItem} from './browserEpubTypes';
import {resolveEpubHref, splitEpubHref} from './epubPath';
import {
  asEpubArray,
  getEpubXmlRecord,
  parseEpubXml,
  readEpubXmlNodeText,
  readEpubZipText,
  type EpubXmlRecord,
} from './epubXml';

export interface BrowserEpubNavigationEntry {
  fragment?: string;
  isMajorTitle?: boolean;
  majorTitle?: string;
  path: string;
  title: string;
}

export async function readBrowserEpubNavigationEntries(input: {
  manifestItems: BrowserEpubManifestItem[];
  opfPath: string;
  spine: EpubXmlRecord | null;
  zip: JSZip;
}) {
  const navigationEntries = await readEpub3NavigationEntries(input);

  if (navigationEntries.length > 0) {
    return navigationEntries;
  }

  return readEpub2NavigationEntries(input);
}

async function readEpub3NavigationEntries(input: {
  manifestItems: BrowserEpubManifestItem[];
  opfPath: string;
  zip: JSZip;
}) {
  const navItem = input.manifestItems.find((item) => item.properties.includes('nav'));

  if (!navItem) {
    return [];
  }

  try {
    const navPath = resolveEpubHref(input.opfPath, navItem.href);
    const document = parseEpubXml(await readEpubZipText(input.zip, navPath));
    const tocSections = collectTocNavigationSections(document);
    const entries: BrowserEpubNavigationEntry[] = [];

    for (const section of tocSections) {
      collectNavigationLists(asEpubArray(section.ol), navPath, undefined, entries);
    }

    return dedupeNavigationEntries(entries);
  } catch {
    return [];
  }
}

function collectTocNavigationSections(value: unknown): EpubXmlRecord[] {
  const record = getEpubXmlRecord(value);

  if (!record) {
    return [];
  }

  const sections: EpubXmlRecord[] = [];
  const navType = typeof record['epub:type'] === 'string' ? record['epub:type'] : record.type;

  if (typeof navType === 'string' && navType.split(/\s+/).includes('toc')) {
    sections.push(record);
  }

  for (const child of Object.values(record)) {
    if (typeof child === 'string' || typeof child === 'number') {
      continue;
    }

    for (const childValue of asEpubArray(child)) {
      sections.push(...collectTocNavigationSections(childValue));
    }
  }

  return sections;
}

function collectNavigationLists(
  lists: unknown[],
  navigationPath: string,
  majorTitle: string | undefined,
  entries: BrowserEpubNavigationEntry[],
) {
  for (const list of lists) {
    const listRecord = getEpubXmlRecord(list);

    if (!listRecord) {
      continue;
    }

    for (const item of asEpubArray(listRecord.li)) {
      collectNavigationListItem(item, navigationPath, majorTitle, entries);
    }
  }
}

function collectNavigationListItem(
  value: unknown,
  navigationPath: string,
  majorTitle: string | undefined,
  entries: BrowserEpubNavigationEntry[],
) {
  const item = getEpubXmlRecord(value);

  if (!item) {
    return;
  }

  const anchor = asEpubArray(item.a).map(getEpubXmlRecord).find(Boolean) ?? null;
  const label = readEpubXmlNodeText(anchor ?? item.span);
  const href = typeof anchor?.href === 'string' ? anchor.href : '';
  const childLists = asEpubArray(item.ol);
  const isMajorTitle = childLists.length > 0;
  const childMajorTitle = childLists.length > 0 && label ? label : majorTitle;

  if (href && label) {
    const {fragment, path} = splitEpubHref(href);
    entries.push({
      fragment: fragment || undefined,
      isMajorTitle: isMajorTitle || undefined,
      majorTitle,
      path: resolveEpubHref(navigationPath, path),
      title: label,
    });
  }

  collectNavigationLists(childLists, navigationPath, childMajorTitle, entries);
}

async function readEpub2NavigationEntries(input: {
  manifestItems: BrowserEpubManifestItem[];
  opfPath: string;
  spine: EpubXmlRecord | null;
  zip: JSZip;
}) {
  const tocId = typeof input.spine?.toc === 'string' ? input.spine.toc : '';
  const ncxItem = (tocId
    ? input.manifestItems.find((item) => item.id === tocId)
    : undefined)
    ?? input.manifestItems.find((item) => item.mediaType === 'application/x-dtbncx+xml');

  if (!ncxItem) {
    return [];
  }

  try {
    const ncxPath = resolveEpubHref(input.opfPath, ncxItem.href);
    const document = parseEpubXml(await readEpubZipText(input.zip, ncxPath));
    const ncx = getEpubXmlRecord(document.ncx) ?? document;
    const navMap = getEpubXmlRecord(ncx.navMap);
    const entries: BrowserEpubNavigationEntry[] = [];

    collectNcxPoints(asEpubArray(navMap?.navPoint), ncxPath, undefined, entries);
    return dedupeNavigationEntries(entries);
  } catch {
    return [];
  }
}

function collectNcxPoints(
  points: unknown[],
  ncxPath: string,
  majorTitle: string | undefined,
  entries: BrowserEpubNavigationEntry[],
) {
  for (const point of points) {
    const navPoint = getEpubXmlRecord(point);

    if (!navPoint) {
      continue;
    }

    const content = getEpubXmlRecord(navPoint.content);
    const title = readEpubXmlNodeText(navPoint.navLabel);
    const childPoints = asEpubArray(navPoint.navPoint);
    const isMajorTitle = childPoints.length > 0;
    const childMajorTitle = childPoints.length > 0 && title ? title : majorTitle;

    if (typeof content?.src === 'string' && title) {
      const {fragment, path} = splitEpubHref(content.src);
      entries.push({
        fragment: fragment || undefined,
        isMajorTitle: isMajorTitle || undefined,
        majorTitle,
        path: resolveEpubHref(ncxPath, path),
        title,
      });
    }

    collectNcxPoints(childPoints, ncxPath, childMajorTitle, entries);
  }
}

function dedupeNavigationEntries(entries: BrowserEpubNavigationEntry[]) {
  const entriesByTarget = new Map<string, BrowserEpubNavigationEntry>();

  for (const entry of entries) {
    const key = `${entry.path}#${entry.fragment ?? ''}`;
    const existing = entriesByTarget.get(key);

    if (!existing || existing.isMajorTitle && !entry.isMajorTitle) {
      entriesByTarget.set(key, entry);
    }
  }

  return Array.from(entriesByTarget.values());
}
