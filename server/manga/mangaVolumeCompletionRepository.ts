import {database} from '../database.js';

const insertCompletedVolumeStatement = database.prepare(`
  INSERT INTO completed_manga_volumes (book_file_id, completed_at)
  VALUES (?, ?)
  ON CONFLICT(book_file_id) DO NOTHING
`);
const deleteCompletedVolumeStatement = database.prepare(`
  DELETE FROM completed_manga_volumes
  WHERE book_file_id = ?
`);
const selectCompletedVolumeIdsStatement = database.prepare(`
  SELECT cmv.book_file_id
  FROM completed_manga_volumes cmv
  JOIN book_files bf ON bf.id = cmv.book_file_id
  WHERE bf.book_id = ?
    AND bf.is_missing = 0
`);

export function markMangaVolumeCompleted(volumeId: string) {
  return insertCompletedVolumeStatement.run(volumeId, new Date().toISOString()).changes > 0;
}

export function clearMangaVolumeCompleted(volumeId: string) {
  return deleteCompletedVolumeStatement.run(volumeId).changes > 0;
}

export function listCompletedMangaVolumeIds(bookId: string) {
  const rows = selectCompletedVolumeIdsStatement.all(bookId) as Array<{book_file_id: string}>;

  return rows.map((row) => row.book_file_id);
}
