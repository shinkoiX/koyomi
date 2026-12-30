import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import type {LibraryBook} from '@/features/library/models/types';
import {primeMangaReader, primeTextReader} from '@/features/reader/models/readerRoutePayloadCache';
import {resumeChapter} from '@/features/reader/models/seriesContinuation';
import {libraryGateway} from '@/services/library/libraryGateway';
import {getMangaPreloadOptions} from './catalogRoutePreload';

export type SeriesContinuationDirection = 'next' | 'previous';

export async function loadContinuation(book: LibraryBook, target: NextSeriesBook, signal: AbortSignal) {
  const chapterId = resumeChapter(target);
  if (book.bookType !== 'Manga') {
    const payload = await libraryGateway.getReaderBook(target.id, {chapterId: chapterId ?? undefined, signal});
    return {
      revision: payload.contentRevision,
      commit: () => primeTextReader(payload, chapterId),
    };
  }

  const options = await getMangaPreloadOptions(target.id, book.shelfId);
  const payload = await libraryGateway.getMangaReaderBook(target.id, {
    ...options, volumeId: chapterId ?? undefined, signal,
  });
  return {
    revision: payload.contentRevision,
    commit: () => primeMangaReader({bookId: target.id, volumeId: chapterId, ...options}, payload),
  };
}
