import {XMLParser} from 'fast-xml-parser';
import JSZip from 'jszip';

import type {
  BrowserEpubManifestItem,
  BrowserEpubOpenPhase,
  BrowserEpubSession,
} from '../models/browserEpubTypes';
import {
  collectEpubDocumentStyleSources,
  mergeEpubBookStyleSources,
} from '@shared/epubBookStyles/epubBookStyleSources.js';
import {buildBrowserEpubChapters} from '../models/epubChapterPlanner';
import {
  readBrowserEpubNavigationEntries,
} from '../models/epubNavigation';
import {normalizeEpubPath, resolveEpubHref} from '../models/epubPath';
import {
  asEpubArray,
  getEpubXmlRecord,
  parseEpubXml,
  readEpubXmlNodeText,
  readEpubZipText,
  type EpubXmlRecord,
} from '../models/epubXml';
import {buildEpubBookStylesheet, type EpubBookStylesheetSource} from './epubBookStylesheet';

const containerParser = new XMLParser({
  attributeNamePrefix: '',
  ignoreAttributes: false,
  removeNSPrefix: true,
});

export async function parseBrowserEpub(input: {
  createObjectUrl?: (content: Uint8Array, mediaType: string) => string;
  documentId: string;
  file: File;
  onPhase?: (phase: BrowserEpubOpenPhase) => void;
  revokeObjectUrl?: (url: string) => void;
}): Promise<BrowserEpubSession> {
  const createObjectUrl = input.createObjectUrl ?? createBrowserObjectUrl;
  const revokeObjectUrl = input.revokeObjectUrl ?? URL.revokeObjectURL;
  const objectUrls: string[] = [];

  try {
    input.onPhase?.('reading');
    const zip = await JSZip.loadAsync(await input.file.arrayBuffer());
    input.onPhase?.('parsing');
    const opfPath = await readPackagePath(zip);
    const packageDocument = parseEpubXml(await readEpubZipText(zip, opfPath));
    const packageRecord = getEpubXmlRecord(getByLocalName(packageDocument, 'package'))
      ?? packageDocument;
    const metadata = getEpubXmlRecord(getByLocalName(packageRecord, 'metadata'));
    const manifest = getEpubXmlRecord(getByLocalName(packageRecord, 'manifest'));
    const spine = getEpubXmlRecord(getByLocalName(packageRecord, 'spine'));
    const manifestItems = readManifestItems(manifest);
    const manifestById = new Map(manifestItems.map((item) => [item.id, item]));
    const spineDocuments = await readSpineDocuments(spine, manifestById, opfPath, zip);

    if (spineDocuments.length === 0) {
      throw new Error('This EPUB does not contain readable chapters.');
    }

    const title = readMetadataText(metadata, 'title') || stripFileExtension(input.file.name);
    const author = readMetadataText(metadata, 'creator') || 'Unknown author';
    const navigationEntries = await readBrowserEpubNavigationEntries({
      manifestItems,
      opfPath,
      spine,
      zip,
    });

    input.onPhase?.('resources');
    const resourceUrls = new Map<string, string>();

    for (const item of manifestItems.filter((manifestItem) => isBrowserEpubResourceType(manifestItem.mediaType))) {
      const resourcePath = resolveEpubHref(opfPath, item.href);
      const resource = zip.file(resourcePath);

      if (!resource) {
        continue;
      }

      const url = createObjectUrl(await resource.async('uint8array'), item.mediaType);
      objectUrls.push(url);
      resourceUrls.set(resourcePath, url);
    }

    const bookStylesheet = buildEpubBookStylesheet(
      await readBookStyleSources(spineDocuments, zip),
      (path) => resourceUrls.get(path) ?? null,
    );
    const chapters = buildBrowserEpubChapters({
      embeddedFontFamilies: bookStylesheet.embeddedFontFamilies,
      fallbackTitle: title,
      navigationEntries,
      resourceUrls,
      spineDocuments,
    });

    if (chapters.length === 0) {
      throw new Error('This EPUB does not contain readable chapters.');
    }

    const coverItem = findCoverItem(metadata, manifestItems);
    const coverPath = coverItem ? resolveEpubHref(opfPath, coverItem.href) : '';
    const cover = coverPath ? resourceUrls.get(coverPath) ?? '' : '';

    return {
      descriptor: {
        author,
        cover,
        documentId: input.documentId,
        fileName: input.file.name,
        size: input.file.size,
        title,
      },
      document: {
        author,
        bookStylesheet: bookStylesheet.css,
        chapters,
        contentRevision: input.documentId,
        documentId: input.documentId,
        title,
      },
      objectUrls,
    };
  } catch (error) {
    objectUrls.forEach(revokeObjectUrl);
    throw error instanceof Error ? error : new Error('The EPUB could not be opened.');
  }
}

async function readPackagePath(zip: JSZip) {
  const containerSource = await readEpubZipText(zip, 'META-INF/container.xml');
  const container = containerParser.parse(containerSource) as Record<string, unknown>;
  const root = getEpubXmlRecord(container.container);
  const rootfiles = getEpubXmlRecord(root?.rootfiles);
  const rootfile = asEpubArray(rootfiles?.rootfile).map(getEpubXmlRecord).find(Boolean);
  const fullPath = typeof rootfile?.['full-path'] === 'string' ? rootfile['full-path'] : '';

  if (!fullPath) {
    throw new Error('This file is not a valid EPUB container.');
  }

  return normalizeEpubPath(fullPath);
}

function readManifestItems(manifest: EpubXmlRecord | null): BrowserEpubManifestItem[] {
  return asEpubArray(getByLocalName(manifest, 'item'))
    .map(getEpubXmlRecord)
    .filter((item): item is EpubXmlRecord => Boolean(item))
    .flatMap((item) => {
      const id = typeof item.id === 'string' ? item.id : '';
      const href = typeof item.href === 'string' ? item.href : '';

      if (!id || !href) {
        return [];
      }

      return [{
        href,
        id,
        mediaType: typeof item['media-type'] === 'string' ? item['media-type'] : '',
        properties: typeof item.properties === 'string'
          ? item.properties.split(/\s+/).filter(Boolean)
          : [],
      }];
    });
}

async function readSpineDocuments(
  spine: EpubXmlRecord | null,
  manifestById: Map<string, BrowserEpubManifestItem>,
  opfPath: string,
  zip: JSZip,
) {
  const documents = asEpubArray(getByLocalName(spine, 'itemref'))
    .map(getEpubXmlRecord)
    .flatMap((itemRef, index) => {
      const idref = typeof itemRef?.idref === 'string' ? itemRef.idref : '';
      const manifestItem = manifestById.get(idref);

      if (!manifestItem || !isReadableBrowserDocument(manifestItem.mediaType)) {
        return [];
      }

      return [{
        index,
        manifestItem,
        path: resolveEpubHref(opfPath, manifestItem.href),
      }];
    });

  return Promise.all(documents.map(async (document) => ({
    ...document,
    markup: await readEpubZipText(zip, document.path),
  })));
}

// Images render in chapters; fonts back the book's @font-face rules.
function isBrowserEpubResourceType(mediaType: string) {
  return mediaType.startsWith('image/')
    || mediaType.startsWith('font/')
    || /^application\/(?:font-|x-font-|vnd\.ms-opentype)/.test(mediaType);
}

async function readBookStyleSources(
  spineDocuments: Array<{markup: string; path: string}>,
  zip: JSZip,
): Promise<EpubBookStylesheetSource[]> {
  const sources = mergeEpubBookStyleSources(spineDocuments.map((document) =>
    collectEpubDocumentStyleSources(document.markup, document.path)));
  const stylesheets = await Promise.all(sources.map(async (source) => {
    if (source.kind === 'inline') {
      return {basePath: source.basePath, css: source.css};
    }

    try {
      return {basePath: source.path, css: await readEpubZipText(zip, source.path)};
    } catch {
      return null;
    }
  }));

  return stylesheets.filter((stylesheet): stylesheet is EpubBookStylesheetSource => stylesheet !== null);
}

function isReadableBrowserDocument(mediaType: string) {
  return mediaType === 'application/xhtml+xml'
    || mediaType === 'text/html'
    || mediaType === '';
}

function readMetadataText(metadata: EpubXmlRecord | null, localName: string) {
  return readEpubXmlNodeText(getByLocalName(metadata, localName));
}

function findCoverItem(
  metadata: EpubXmlRecord | null,
  manifestItems: BrowserEpubManifestItem[],
) {
  const epub3Cover = manifestItems.find((item) => item.properties.includes('cover-image'));

  if (epub3Cover) {
    return epub3Cover;
  }

  const coverMeta = asEpubArray(getByLocalName(metadata, 'meta'))
    .map(getEpubXmlRecord)
    .find((item) => item?.name === 'cover' && typeof item.content === 'string');
  return manifestItems.find((item) => item.id === coverMeta?.content);
}

function getByLocalName(record: EpubXmlRecord | null, localName: string): unknown {
  if (!record) {
    return undefined;
  }

  const key = Object.keys(record).find((candidate) =>
    candidate.split(':').at(-1)?.toLowerCase() === localName.toLowerCase());
  return key ? record[key] : undefined;
}

function stripFileExtension(fileName: string) {
  return fileName.replace(/\.epub$/i, '') || 'Untitled EPUB';
}

function createBrowserObjectUrl(content: Uint8Array, mediaType: string) {
  const copiedBuffer = content.buffer.slice(
    content.byteOffset,
    content.byteOffset + content.byteLength,
  ) as ArrayBuffer;
  return URL.createObjectURL(new Blob([copiedBuffer], {type: mediaType}));
}
