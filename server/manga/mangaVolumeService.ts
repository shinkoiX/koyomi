import path from 'node:path';

import {listBookFilesByBookId} from '../books/bookFileRepository.js';
import {compareNaturalText} from '../sortUtils.js';
import type {BookChaptersPayload} from '../types.js';

export function getMangaBookVolumes(bookId: string): BookChaptersPayload {
  const volumes = listBookFilesByBookId(bookId)
    .filter((bookFile) => !bookFile.isMissing)
    .sort((left, right) =>
      compareNaturalText(getVolumeTitle(left.fileName), getVolumeTitle(right.fileName))
      || compareNaturalText(left.storedPath, right.storedPath),
    )
    .map((bookFile, index) => ({
      id: bookFile.id,
      order: index,
      title: getVolumeTitle(bookFile.fileName),
    }));

  return {
    bookId,
    chapters: volumes,
  };
}

function getVolumeTitle(fileName: string) {
  return path.parse(fileName).name;
}
