import fs from 'node:fs';

import {deleteBook} from './bookRepository.js';
import {listBookFilesByBookId} from './bookFileRepository.js';
import {resolveStoredShelfPath} from '../pathUtils.js';

export async function deleteLibraryBook(input: {
  bookId: string;
  deleteSourceFiles: boolean;
}) {
  if (input.deleteSourceFiles) {
    await deleteBookSourceFiles(input.bookId);
  }

  deleteBook(input.bookId);
}

async function deleteBookSourceFiles(bookId: string) {
  const sourceFilePaths = [
    ...new Set(listBookFilesByBookId(bookId).map((bookFile) => resolveStoredShelfPath(bookFile.storedPath))),
  ];

  for (const sourceFilePath of sourceFilePaths) {
    await fs.promises.rm(sourceFilePath, {force: true});
  }
}
