import type {
  MangaReaderPayload,
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
  ReaderBookPayload,
} from '@/features/library/models/types';
import {createRouteDataCacheStore} from '@/services/library/routeDataCache';

interface MangaReaderRoutePayloadKey {
  bookId: string;
  doublePageIncludesCover: boolean;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
  volumeId: string | null;
}

const readerRoutePayloadCache = createRouteDataCacheStore({
  freshTtlMs: 10 * 60 * 1000,
  maxEntries: 4,
  staleTtlMs: 10 * 60 * 1000,
});

export function loadTextReaderRoutePayload(
  bookId: string,
  chapterId: string | null,
  load: () => Promise<ReaderBookPayload>,
) {
  return readerRoutePayloadCache.load(
    getTextReaderRoutePayloadKey(bookId, chapterId),
    load,
  ).then((payload) => {
    writeSelectedTextReaderRoutePayloadAlias(bookId, chapterId, payload);
    return payload;
  });
}

export function prefetchTextReaderRoutePayload(
  bookId: string,
  chapterId: string | null,
  load: () => Promise<ReaderBookPayload>,
) {
  return readerRoutePayloadCache.prefetch(
    getTextReaderRoutePayloadKey(bookId, chapterId),
    load,
  ).then((payload) => {
    writeSelectedTextReaderRoutePayloadAlias(bookId, chapterId, payload);
    return payload;
  });
}

export function loadMangaReaderRoutePayload(
  key: MangaReaderRoutePayloadKey,
  load: () => Promise<MangaReaderPayload>,
) {
  return readerRoutePayloadCache.load(getMangaReaderRoutePayloadKey(key), load);
}

export function prefetchMangaReaderRoutePayload(
  key: MangaReaderRoutePayloadKey,
  load: () => Promise<MangaReaderPayload>,
) {
  return readerRoutePayloadCache.prefetch(getMangaReaderRoutePayloadKey(key), load);
}

export function primeTextReader(payload: ReaderBookPayload, chapterId: string | null) {
  readerRoutePayloadCache.write(getTextReaderRoutePayloadKey(payload.bookId, chapterId), payload);
  writeSelectedTextReaderRoutePayloadAlias(payload.bookId, chapterId, payload);
}

export function primeMangaReader(key: MangaReaderRoutePayloadKey, payload: MangaReaderPayload) {
  readerRoutePayloadCache.write(getMangaReaderRoutePayloadKey(key), payload);
}

export function clearReaderRoutePayloadCache() {
  readerRoutePayloadCache.clear();
}

function writeSelectedTextReaderRoutePayloadAlias(
  bookId: string,
  requestedChapterId: string | null,
  payload: ReaderBookPayload,
) {
  if (requestedChapterId !== payload.selectedChapterId) {
    readerRoutePayloadCache.write(
      getTextReaderRoutePayloadKey(bookId, payload.selectedChapterId),
      payload,
    );
  }
}

function getTextReaderRoutePayloadKey(bookId: string, chapterId: string | null) {
  return `text:${bookId}:${chapterId ?? '__default__'}`;
}

function getMangaReaderRoutePayloadKey(key: MangaReaderRoutePayloadKey) {
  return [
    'manga',
    key.bookId,
    key.volumeId ?? '__default__',
    key.pageLayout,
    key.pageTurnDirection,
    key.doublePageIncludesCover ? 'cover-spread' : 'cover-single',
  ].join(':');
}
