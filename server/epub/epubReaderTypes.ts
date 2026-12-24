import type {ReaderChapterRecord} from '../types.js';

export interface ParsedChapter extends ReaderChapterRecord {
  sourceSpans?: {path: string; index: number; length: number}[];
  sourceSpine?: number;
  implicitTitle?: boolean;
  // Title tracks the catalog book name, optionally followed by a split-part suffix.
  bookTitleSuffix?: string;
  paragraphs: string[];
}

export interface CachedReaderDocument {
  author: string;
  // The book's stylesheets scoped to the reader content.
  bookStylesheet: string;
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

export interface ReadableSpineDocument {
  index: number;
  manifestItem: ManifestItem;
  markup: string;
  path: string;
}

export interface TocEntry {
  fragment?: string;
  isMajorTitle?: boolean;
  majorTitle?: string;
  path: string;
  title: string;
}

export type XmlRecord = Record<string, unknown>;
export type OrderedXmlNode = Record<string, unknown>;
