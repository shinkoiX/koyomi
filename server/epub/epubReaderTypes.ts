import type {ReaderChapterRecord} from '../types.js';

export interface ParsedChapter extends ReaderChapterRecord {
  paragraphs: string[];
}

export interface CachedReaderDocument {
  author: string;
  cacheKey: string;
  chapters: ParsedChapter[];
  title: string;
}

export interface ManifestItem {
  href: string;
  id: string;
  mediaType: string;
  properties: string[];
}

export interface SpineItemRef {
  itemIdRef: string;
}

export interface TocEntry {
  isMajorTitle?: boolean;
  majorTitle?: string;
  path: string;
  title: string;
}

export type XmlRecord = Record<string, unknown>;
export type OrderedXmlNode = Record<string, unknown>;
