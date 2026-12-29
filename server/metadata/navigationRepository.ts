import {volumeInfo} from '../books/volumeLabels.js';
import {database} from '../database.js';
import {compareNaturalText} from '../sortUtils.js';
import type {BookFileRecord} from '../types.js';
import type {SeriesBook, SeriesMembership} from '../../shared/library/bookNavigation.js';
import type {CompanionFields, FileNavigation, IndexedNavigation} from './companionTypes.js';

const getIndex = database.prepare('SELECT data FROM file_navigation WHERE file_id = ? AND fingerprint = ?');
const getNavigation = database.prepare(`
  SELECT json_extract(data, '$.file') AS data FROM file_navigation WHERE file_id = ? AND fingerprint = ?
`);
const saveIndex = database.prepare(`
  INSERT INTO file_navigation(file_id, fingerprint, data) VALUES (?, ?, ?)
  ON CONFLICT(file_id) DO UPDATE SET fingerprint = excluded.fingerprint, data = excluded.data
  WHERE data != excluded.data OR fingerprint != excluded.fingerprint
`);

export function readIndex(file: BookFileRecord): IndexedNavigation | undefined {
  const row = getIndex.get(file.id, file.contentFingerprint) as {data: string} | undefined;
  return row && JSON.parse(row.data);
}

export function getFileNavigation(file: BookFileRecord): FileNavigation {
  const row = getNavigation.get(file.id, file.contentFingerprint) as {data: string} | undefined;
  return row ? JSON.parse(row.data) : {};
}

export function saveNavigation(file: BookFileRecord, data: IndexedNavigation) {
  saveIndex.run(file.id, file.contentFingerprint, JSON.stringify(data));
}

export function saveCompanion(bookId: string, metadata?: CompanionFields, series?: SeriesMembership) {
  if (!metadata && !series) {
    database.prepare('DELETE FROM book_companions WHERE book_id = ?').run(bookId);
    return;
  }
  database.prepare(`
    INSERT INTO book_companions (book_id, metadata, series_key, series_position, series_name)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(book_id) DO UPDATE SET metadata = excluded.metadata, series_key = excluded.series_key,
      series_position = excluded.series_position, series_name = excluded.series_name
    WHERE metadata != excluded.metadata OR series_key IS NOT excluded.series_key
       OR series_position IS NOT excluded.series_position OR series_name IS NOT excluded.series_name
  `).run(bookId, JSON.stringify(metadata ?? {}), series?.key ?? null, series?.position ?? null, series?.name ?? null);
}

export function getCompanionInfo(bookId: string) {
  const row = database.prepare('SELECT metadata, series_name, series_position FROM book_companions WHERE book_id = ?')
    .get(bookId) as {metadata: string; series_name: string | null; series_position: number | null} | undefined;
  return row && {
    fields: Object.keys(JSON.parse(row.metadata)),
    seriesName: row.series_name,
    seriesPosition: row.series_position,
  };
}

export function getBookSeriesKey(bookId: string): string | null {
  const row = database.prepare('SELECT series_key FROM book_companions WHERE book_id = ?')
    .get(bookId) as {series_key: string | null} | undefined;
  return row?.series_key ?? null;
}

export function listSeriesBooks(bookId: string): SeriesBook[] {
  const rows = database.prepare(`
    SELECT b.id, b.title, b.cover_thumbnail AS coverThumbnail, c.series_position AS position, c.series_name AS seriesName
    FROM book_companions current
    JOIN books owner ON owner.id = current.book_id
    JOIN book_companions c ON c.series_key = current.series_key
    JOIN catalog_books b ON b.id = c.book_id AND b.shelf_id = owner.shelf_id
    WHERE current.book_id = ? AND EXISTS
      (SELECT 1 FROM book_files f WHERE f.book_id = b.id AND f.is_missing = 0)
  `).all(bookId) as Array<Omit<SeriesBook, 'position'> & {position: number | null; seriesName: string}>;
  return rows.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity)
    || compareNaturalText(a.title, b.title) || a.id.localeCompare(b.id))
    .map(({position, seriesName, ...book}) => ({
      ...book,
      ...(position != null && {position}),
      volume: volumeInfo({title: book.title, seriesName, position}),
    }));
}
