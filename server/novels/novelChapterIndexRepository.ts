import {database} from '../database.js';
import type {BookFileRecord} from '../types.js';
import type {NovelChapterIndex} from './novelChapterIndex.js';

const readIndex = database.prepare(`
  SELECT data FROM novel_chapter_indexes WHERE file_id = ? AND fingerprint = ?
`);
const hasIndex = database.prepare(`
  SELECT 1 FROM novel_chapter_indexes WHERE file_id = ? AND fingerprint = ?
`);
const writeIndex = database.prepare(`
  INSERT INTO novel_chapter_indexes (file_id, fingerprint, data)
  SELECT id, content_fingerprint, ? FROM book_files WHERE id = ? AND content_fingerprint = ?
  ON CONFLICT(file_id) DO UPDATE SET fingerprint = excluded.fingerprint, data = excluded.data
`);

export function readNovelChapterIndex(file: BookFileRecord): NovelChapterIndex | undefined {
  const row = readIndex.get(file.id, file.contentFingerprint) as {data: string} | undefined;
  return row && JSON.parse(row.data);
}

export function hasNovelChapterIndex(file: BookFileRecord) {
  return Boolean(hasIndex.get(file.id, file.contentFingerprint));
}

export function saveNovelChapterIndex(file: BookFileRecord, index: NovelChapterIndex) {
  // A scan can replace or delete the file while an earlier request is still parsing it.
  writeIndex.run(JSON.stringify(index), file.id, file.contentFingerprint);
}
