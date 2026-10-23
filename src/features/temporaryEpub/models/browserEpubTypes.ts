export type BrowserEpubOpenPhase = 'reading' | 'parsing' | 'resources';

export interface BrowserEpubDescriptor {
  author: string;
  cover: string;
  documentId: string;
  fileName: string;
  size: number;
  title: string;
}

export interface BrowserEpubChapter {
  id: string;
  majorTitle?: string;
  order: number;
  paragraphs: string[];
  title: string;
}

export interface BrowserEpubDocument {
  author: string;
  // The book's stylesheets scoped to the reader content.
  bookStylesheet: string;
  chapters: BrowserEpubChapter[];
  contentRevision: string;
  documentId: string;
  title: string;
}

export interface BrowserEpubSession {
  descriptor: BrowserEpubDescriptor;
  document: BrowserEpubDocument;
  objectUrls: string[];
}

export interface BrowserEpubManifestItem {
  href: string;
  id: string;
  mediaType: string;
  properties: string[];
}

export interface BrowserEpubSpineDocument {
  index: number;
  manifestItem: BrowserEpubManifestItem;
  markup: string;
  path: string;
}
