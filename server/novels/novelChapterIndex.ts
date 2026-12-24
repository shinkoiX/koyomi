import {getReaderZipArchiveVersion} from '../archive/readerZipArchiveCache.js';
import type {ParsedChapter} from '../epub/epubReaderTypes.js';
import type {BookFileRecord, ReaderChapterRecord} from '../types.js';
import {readNovelChapterIndex, saveNovelChapterIndex} from './novelChapterIndexRepository.js';
import {getNovelFormatAdapter} from './novelFormatRegistry.js';

export interface NovelChapterIndex {
  chapters: Pick<ParsedChapter, 'id' | 'order' | 'majorTitle' | 'title' | 'bookTitleSuffix'>[];
  implicit: boolean;
}

export function chapterTitle(chapter: Pick<ParsedChapter, 'title' | 'bookTitleSuffix'>, bookTitle: string) {
  return chapter.bookTitleSuffix == null ? chapter.title : bookTitle + chapter.bookTitleSuffix;
}

export function chapterSummaries(chapters: NovelChapterIndex['chapters'], bookTitle: string): ReaderChapterRecord[] {
  return chapters.map((chapter) => ({
    id: chapter.id, majorTitle: chapter.majorTitle, order: chapter.order, title: chapterTitle(chapter, bookTitle),
  }));
}

export function readNovelStructure(file: BookFileRecord) {
  return getNovelFormatAdapter(file.storedPath).readChapterStructure({
    bookFile: file,
    bookId: file.bookId,
    fallbackTitle: '',
    resourceVersion: getReaderZipArchiveVersion(file),
  });
}

async function buildIndex(file: BookFileRecord) {
  const structure = await readNovelStructure(file);
  const index: NovelChapterIndex = {
    chapters: structure.map(({id, order, title, majorTitle, bookTitleSuffix}) => ({
      id, order, title, majorTitle, bookTitleSuffix,
    })),
    implicit: structure.every((chapter) => chapter.implicitTitle),
  };
  saveNovelChapterIndex(file, index);
  return {structure, index};
}

const pending = new Map<string, ReturnType<typeof buildIndex>>();

export function indexNovelChapters(file: BookFileRecord) {
  const key = getReaderZipArchiveVersion(file);
  const current = pending.get(key);
  if (current !== undefined) return current;

  const request = buildIndex(file).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

export async function getNovelChapterIndex(file: BookFileRecord) {
  return readNovelChapterIndex(file) ?? (await indexNovelChapters(file)).index;
}
