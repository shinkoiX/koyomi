import {getBookContentRevision} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {database} from '../database.js';
import {markMangaVolumeCompletedFromProgress} from '../manga/mangaVolumeCompletionService.js';
import type {UpdateReadingProgressInput} from '../types.js';
import {markBookCompleted} from './completedBookRepository.js';
import {upsertReadingProgress} from './readingProgressRepository.js';

const saveReadingProgressTransaction = database.transaction((input: UpdateReadingProgressInput) => {
  const progress = upsertReadingProgress(input);
  const book = getCatalogBookById(input.bookId);
  const isCurrentRevision = input.contentRevision === getBookContentRevision(input.bookId);
  let completionChanged = false;
  let volumeCompletionChanged = false;

  if (book?.bookType === 'Manga' && progress.chapterProgress === 1 && isCurrentRevision) {
    const change = markMangaVolumeCompletedFromProgress(input.bookId, progress.chapterId);

    completionChanged = change?.bookCompletionChanged ?? false;
    volumeCompletionChanged = change?.volumeCompletionChanged ?? false;
  } else if (book?.bookType !== 'Manga' && progress.bookProgress === 1 && isCurrentRevision) {
    completionChanged = markBookCompleted(input.bookId);
  }

  return {completionChanged, progress, volumeCompletionChanged};
});

export function saveReadingProgress(input: UpdateReadingProgressInput) {
  return saveReadingProgressTransaction(input);
}
