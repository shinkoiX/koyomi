import path from 'node:path';

import type {Logger} from 'pino';

import type {ParsedChapter} from '../epub/epubReaderTypes.js';
import type {ScannedBookMetadata} from '../scanning/scannedBookMetadata.js';
import type {BookFileRecord} from '../types.js';

export interface ScanNovelMetadataInput {
  contentFingerprint: string;
  coverDirectoryPath?: string;
  coverPublicBasePath?: string;
  fallbackTitle: string;
  filePath: string;
  logger?: Logger;
}

export interface ReadNovelDocumentInput {
  bookFile: BookFileRecord;
  bookId: string;
  fallbackTitle: string;
  resourceVersion: string;
}

export interface NovelReaderDocument {
  bookStylesheet: string;
  chapters: ParsedChapter[];
}

export interface LazyNovelChapterSummary {
  bookTitleSuffix?: string;
  id: string;
  implicitTitle?: boolean;
  majorTitle?: string;
  order: number;
  title: string;
}

export interface LazyNovelReaderDocument {
  bookStylesheet: string;
  chapterSummaries: LazyNovelChapterSummary[];
  resolveChapter(chapterId?: string): Promise<ParsedChapter>;
  resolveChapters(chapterIds: string[]): Promise<ParsedChapter[]>;
}

export interface NovelReaderResource {
  buffer: Buffer;
  contentType: string;
  contentVersion: string;
  path: string;
}

export interface NovelFormatAdapter {
  readonly extensions: readonly string[];
  openLazyDocument?(input: ReadNovelDocumentInput): Promise<LazyNovelReaderDocument>;
  readChapterStructure(input: ReadNovelDocumentInput): Promise<ParsedChapter[]>;
  readDocument(input: ReadNovelDocumentInput): Promise<NovelReaderDocument>;
  readResource(bookFile: BookFileRecord, resourcePath: string): Promise<NovelReaderResource>;
  scanMetadata(input: ScanNovelMetadataInput): Promise<ScannedBookMetadata>;
}

export function guessNovelResourceContentType(resourcePath: string) {
  const extension = path.posix.extname(resourcePath.replace(/\\/g, '/')).toLowerCase();

  switch (extension) {
    case '.avif':
      return 'image/avif';
    case '.bmp':
      return 'image/bmp';
    case '.gif':
      return 'image/gif';
    case '.jpeg':
    case '.jpg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.svg':
      return 'image/svg+xml';
    case '.webp':
      return 'image/webp';
    case '.otf':
      return 'font/otf';
    case '.ttf':
      return 'font/ttf';
    case '.woff':
      return 'font/woff';
    case '.woff2':
      return 'font/woff2';
    case '.css':
      return 'text/css; charset=utf-8';
    default:
      return 'application/octet-stream';
  }
}
