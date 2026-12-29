import path from 'node:path';

import type {SeriesMembership} from '../../shared/library/bookNavigation.js';
import {cleanVolumeTitle, parseVolumeTitle, titleIdentity} from '../books/volumeLabels.js';
import {stripMangaArchiveExtension} from '../manga/mangaBookGrouping.js';
import {resolveRelativeStoredPath} from '../pathUtils.js';
import type {BookFileRecord, BookRecord, ShelfRecord} from '../types.js';

interface Candidate {
  bookId: string;
  name: string;
  number?: number;
  first: boolean;
  matchesFolder: boolean;
}

export type SeriesInferenceFile = Pick<BookFileRecord, 'bookId' | 'fileName' | 'sourceType' | 'storedPath'>;
export type SeriesInferenceBook = Pick<BookRecord, 'id' | 'title'>;

export function inferShelfSeries(
  shelf: ShelfRecord,
  files: SeriesInferenceFile[],
  books: SeriesInferenceBook[],
): Map<string, SeriesMembership> {
  if (shelf.bookType !== 'Manga') {
    return inferNovelSeries(shelf, files, books);
  }

  const titles = new Map(books.map((book) => [book.id, cleanVolumeTitle(book.title)]));
  const folderGroups = new Map<string, Candidate[]>();
  const rootFiles: SeriesInferenceFile[] = [];

  for (const file of files) {
    const folder = getRelativeFolder(shelf, file);
    if (!folder) {
      rootFiles.push(file);
      continue;
    }

    const rawFolderName = path.basename(folder);
    const cleanedFolderName = cleanFolderSeriesName(rawFolderName) || rawFolderName;
    const title = titles.get(file.bookId) ?? '';
    const stem = cleanVolumeTitle(stripMangaArchiveExtension(file.fileName));
    const parsed = parseVolumeTitle(title) ?? parseVolumeTitle(stem);
    const normalized = titleIdentity(cleanedFolderName);
    const key = JSON.stringify([file.sourceType, folder]);
    const candidates = folderGroups.get(key) ?? [];

    candidates.push({
      bookId: file.bookId,
      name: cleanedFolderName,
      number: parsed?.number,
      matchesFolder: true,
      first: Boolean(normalized) && (titleIdentity(title) === normalized || titleIdentity(stem) === normalized),
    });
    folderGroups.set(key, candidates);
  }

  const series = new Map<string, SeriesMembership>();
  assignSeriesMemberships(series, folderGroups, {requireNumberOrFolderMatch: false});

  if (rootFiles.length >= 2) {
    const rootSeries = inferTitleGroupedSeries(shelf, rootFiles, books, {isManga: true});
    for (const [bookId, membership] of rootSeries) {
      series.set(bookId, membership);
    }
  }

  return series;
}

export function inferNovelSeries(
  shelf: ShelfRecord,
  files: SeriesInferenceFile[],
  books: SeriesInferenceBook[],
): Map<string, SeriesMembership> {
  return inferTitleGroupedSeries(shelf, files, books, {isManga: false});
}

function inferTitleGroupedSeries(
  shelf: ShelfRecord,
  files: SeriesInferenceFile[],
  books: SeriesInferenceBook[],
  options: {isManga: boolean},
) {
  const titles = new Map(books.map((book) => [book.id, cleanVolumeTitle(book.title)]));
  const groups = new Map<string, Candidate[]>();

  for (const file of files) {
    const folder = getRelativeFolder(shelf, file);
    const name = folder ? cleanFolderSeriesName(path.basename(folder)) : '';
    const label = titleIdentity(name);
    const title = titles.get(file.bookId) ?? '';
    const rawStem = options.isManga
      ? stripMangaArchiveExtension(file.fileName)
      : path.parse(file.fileName).name;
    const stem = cleanVolumeTitle(rawStem);
    const number = parseVolumeTitle(title) ?? parseVolumeTitle(stem);
    const matchesFolder = Boolean(label) && (
      titleIdentity(title).startsWith(label) || titleIdentity(stem).startsWith(label) ||
      number?.base === ''
    );
    const base = matchesFolder ? name : (number?.base ?? title);
    const normalized = titleIdentity(base);
    if (!normalized) continue;
    // Keep similarly named series in separate directories or sources independent.
    const key = JSON.stringify([file.sourceType, folder, normalized]);
    const candidates = groups.get(key) ?? [];
    candidates.push({
      bookId: file.bookId,
      name: base,
      number: number?.number,
      matchesFolder,
      first: titleIdentity(title) === normalized || titleIdentity(stem) === normalized,
    });
    groups.set(key, candidates);
  }

  const series = new Map<string, SeriesMembership>();
  assignSeriesMemberships(series, groups, {requireNumberOrFolderMatch: true});
  return series;
}

function assignSeriesMemberships(
  target: Map<string, SeriesMembership>,
  groups: Map<string, Candidate[]>,
  options: {requireNumberOrFolderMatch: boolean},
) {
  for (const [key, members] of groups) {
    if (members.length < 2) continue;
    const numbered = members.filter((member) => member.number !== undefined);
    if (options.requireNumberOrFolderMatch && !numbered.length && !members.every((item) => item.matchesFolder)) {
      continue;
    }
    const unnumbered = members.filter((member) => member.number === undefined);
    const needsFirst = numbered.some((entry) => entry.number === 2) && !numbered.some((entry) => entry.number === 1);
    const first = needsFirst
      ? unnumbered.find((item) => item.first) ?? (unnumbered.length === 1 ? unnumbered[0] : undefined)
      : undefined;
    for (const item of members) {
      target.set(item.bookId, {
        key,
        name: members[0].name,
        position: item === first ? 1 : item.number,
      });
    }
  }
}

function getRelativeFolder(shelf: ShelfRecord, file: SeriesInferenceFile) {
  const root = file.sourceType === 'watch' ? shelf.watchedPath : shelf.uploadsPath;
  if (!root) return '';
  const relativeFilePath = resolveRelativeStoredPath(root, file.storedPath);
  if (!relativeFilePath) return '';
  const relativeFolder = path.dirname(relativeFilePath);
  if (!relativeFolder || relativeFolder === '.') return '';
  return relativeFolder.split(path.sep).join('/');
}

function cleanFolderSeriesName(folderName: string) {
  return cleanVolumeTitle(folderName).replace(/\s+(?:vol(?:ume)?\.?\s*)?\d+\s*[-~〜]\s*\d+$/iu, '');
}
