import path from 'node:path';

import type {SeriesMembership} from '../../shared/library/bookNavigation.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import type {BookFileRecord, BookRecord, ShelfRecord} from '../types.js';

interface Candidate {
  bookId: string;
  name: string;
  number?: number;
  first: boolean;
  matchesFolder: boolean;
}

// Ignore edition and author labels when matching, but keep catalog titles intact.
function cleanName(value: string) {
  return value.normalize('NFKC')
    .replace(/^(?:(?:\[[^\]]+\]|【[^】]+】)\s*)+/u, '')
    .replace(/\s+\((?!\d+\))[^()]*\)\s*$/u, '')
    .replace(/\s*--\s.*$/u, '')
    .replace(/\s+/gu, ' ').trim();
}

function identity(value: string) {
  return value.replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
}

function volumeNumber(text: string) {
  const digits = /(?:^|[\s~〜#]|(?<=\p{L})|\(|第|\bvol(?:ume)?\.?\s*|\bbook\s+)(\d+(?:\.\d+)?)(?=$|[\s巻卷冊册部()~〜:【])/iu.exec(text);
  if (digits) {
    const base = text.slice(0, digits.index).trim();
    if (/#EX$/iu.test(base)) return;
    return {base, number: Number(digits[1])};
  }
  const roman = /\s+(X{0,3}(?:IX|IV|V?I{0,3}))(?=\s|$)/u.exec(text);
  if (!roman?.[1]) return;
  const units = [...roman[1]].map((letter) => letter === 'X' ? 10 : letter === 'V' ? 5 : 1);
  const number = units.reduce((sum, n, i) => sum + (n < units[i + 1] ? -n : n), 0);
  return {base: text.replace(roman[0], '').trim(), number};
}

export function inferNovelSeries(
  shelf: ShelfRecord,
  files: Pick<BookFileRecord, 'bookId' | 'fileName' | 'sourceType' | 'storedPath'>[],
  books: Pick<BookRecord, 'id' | 'title'>[],
) {
  const titles = new Map(books.map((book) => [book.id, cleanName(book.title)]));
  const groups = new Map<string, Candidate[]>();
  for (const file of files) {
    const root = file.sourceType === 'watch' ? shelf.watchedPath : shelf.uploadsPath;
    const folder = path.relative(resolveStoredShelfPath(root), path.dirname(resolveStoredShelfPath(file.storedPath)));
    const name = cleanName(path.basename(folder)).replace(/\s+(?:vol(?:ume)?\.?\s*)?\d+\s*[-~〜]\s*\d+$/iu, '');
    const label = identity(name);
    const title = titles.get(file.bookId)!;
    const stem = cleanName(path.parse(file.fileName).name);
    const number = volumeNumber(title) ?? volumeNumber(stem);
    const matchesFolder = Boolean(label) && (
      identity(title).startsWith(label) || identity(stem).startsWith(label) ||
      number?.base === ''
    );
    const base = matchesFolder ? name : (number?.base ?? title);
    const normalized = identity(base);
    if (!normalized) continue;
    // Keep similarly named series in separate directories or sources independent.
    const key = JSON.stringify([file.sourceType, folder, normalized]);
    const candidates = groups.get(key) ?? [];
    candidates.push({
      bookId: file.bookId, name: base, number: number?.number, matchesFolder,
      first: identity(title) === normalized || identity(stem) === normalized,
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
