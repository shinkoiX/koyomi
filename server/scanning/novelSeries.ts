import path from 'node:path';

import type {SeriesMembership} from '../../shared/library/bookNavigation.js';
import {cleanVolumeTitle, parseVolumeTitle, titleIdentity} from '../books/volumeLabels.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import type {BookFileRecord, BookRecord, ShelfRecord} from '../types.js';

interface Candidate {
  bookId: string;
  name: string;
  number?: number;
  first: boolean;
  matchesFolder: boolean;
}

export function inferNovelSeries(
  shelf: ShelfRecord,
  files: Pick<BookFileRecord, 'bookId' | 'fileName' | 'sourceType' | 'storedPath'>[],
  books: Pick<BookRecord, 'id' | 'title'>[],
) {
  const titles = new Map(books.map((book) => [book.id, cleanVolumeTitle(book.title)]));
  const groups = new Map<string, Candidate[]>();
  for (const file of files) {
    const root = file.sourceType === 'watch' ? shelf.watchedPath : shelf.uploadsPath;
    const folder = path.relative(resolveStoredShelfPath(root), path.dirname(resolveStoredShelfPath(file.storedPath)));
    const name = cleanVolumeTitle(path.basename(folder)).replace(/\s+(?:vol(?:ume)?\.?\s*)?\d+\s*[-~〜]\s*\d+$/iu, '');
    const label = titleIdentity(name);
    const title = titles.get(file.bookId)!;
    const stem = cleanVolumeTitle(path.parse(file.fileName).name);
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
      bookId: file.bookId, name: base, number: number?.number, matchesFolder,
      first: titleIdentity(title) === normalized || titleIdentity(stem) === normalized,
    });
    groups.set(key, candidates);
  }

  const series = new Map<string, SeriesMembership>();
  for (const [key, members] of groups) {
    if (members.length < 2) continue;
    const numbered = members.filter((member) => member.number !== undefined);
    if (!numbered.length && !members.every((item) => item.matchesFolder)) continue;
    const unnumbered = members.filter((member) => member.number === undefined);
    const needsFirst = numbered.some((entry) => entry.number === 2) && !numbered.some((entry) => entry.number === 1);
    const first = needsFirst
      ? unnumbered.find((item) => item.first) ?? (unnumbered.length === 1 ? unnumbered[0] : undefined)
      : undefined;
    for (const item of members) {
      series.set(item.bookId, {key, name: members[0].name, position: item === first ? 1 : item.number});
    }
  }
  return series;
}
