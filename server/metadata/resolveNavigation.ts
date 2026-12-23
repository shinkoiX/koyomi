import fs from 'node:fs/promises';
import type {NavigationEntry} from '../../shared/library/bookNavigation.js';
import {getReaderZipArchiveVersion} from '../archive/readerZipArchiveCache.js';
import type {ParsedChapter} from '../epub/epubReaderTypes.js';
import {readParagraphAnchorTargets} from '../epub/epubTocChapterReader.js';
import {getNovelFormatAdapter} from '../novels/novelFormatRegistry.js';
import {decodeTextBuffer} from '../novels/txt/txtEncoding.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import type {BookFileRecord} from '../types.js';
import type {ChapterStart, CompanionChapter, EmbeddedNavigation} from './companionTypes.js';

export function resolveMangaNavigation(file: BookFileRecord, native: EmbeddedNavigation, chapters?: CompanionChapter[]) {
  if (!chapters) {
    return native.entries?.length ? native.entries.map((entry) => ({...entry, chapterId: file.id})) : undefined;
  }
  let last = -1;
  return chapters.map(({title, start}): NavigationEntry => {
    const index = 'page' in start ? start.page - 1 : 'href' in start ? native.targets?.[start.href] : undefined;
    if (typeof index !== 'number' || index < 0 || index >= file.pageCount || index <= last) {
      throw new Error('Invalid or unordered page in companion.');
    }
    last = index;
    return {title, chapterId: file.id, index, ...('page' in start && start.side ? {side: start.side} : {})};
  });
}

export async function resolveNovelNavigation(file: BookFileRecord, entries: CompanionChapter[]) {
  const {chapters} = await getNovelFormatAdapter(file.storedPath).readDocument({
    bookFile: file,
    bookId: file.bookId,
    fallbackTitle: file.fileName,
    resourceVersion: getReaderZipArchiveVersion(file),
  });
  const lines = file.fileName.toLowerCase().endsWith('.txt')
    ? decodeTextBuffer(await fs.readFile(resolveStoredShelfPath(file.storedPath))).split('\n')
    : [];
  return resolveTextTargets(chapters, entries, lines);
}

export function resolveTextTargets(chapters: ParsedChapter[], entries: CompanionChapter[], lines: string[]) {
  const lineNumbers = lines.flatMap((line, i) => line.trim() ? [i + 1] : []);
  const addresses = new Map<string, {chapter: ParsedChapter; index: number}>();
  let paragraph = 0;
  for (const chapter of chapters) {
    for (const span of chapter.sourceSpans ?? []) {
      if (!addresses.has(span.path)) addresses.set(span.path, {chapter, index: span.index});
      for (let index = span.index; index < span.index + span.length; index++) {
        for (const id of readParagraphAnchorTargets(chapter.paragraphs[index])) {
          addresses.set(span.path + '#' + id, {chapter, index});
        }
      }
    }
    if (lines.length) {
      chapter.paragraphs.forEach((_, index) => addresses.set('line:' + lineNumbers[paragraph++], {chapter, index}));
    }
  }
  function resolve(start: ChapterStart) {
    if ('line' in start) return addresses.get('line:' + start.line);
    if ('href' in start) return addresses.get(start.href);
    if ('spine' in start) {
      const chapter = chapters.find((item) => item.sourceSpine === start.spine);
      if (chapter && start.paragraph <= chapter.paragraphs.length) return {chapter, index: start.paragraph - 1};
    }
  }
  let order = -1;
  let previous = -1;
  return entries.map(({start, title}): NavigationEntry => {
    const target = resolve(start);
    if (!target || target.chapter.order < order || (target.chapter.order === order && target.index <= previous)) {
      throw new Error('Invalid or unordered text target in companion.');
    }
    order = target.chapter.order;
    previous = target.index;
    return {chapterId: target.chapter.id, index: target.index, title};
  });
}
