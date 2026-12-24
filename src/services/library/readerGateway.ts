import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import type {
  MangaReaderPayload,
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
  ReaderBookChaptersPayload,
  ReaderBookPayload,
  ReadingProgress,
  UpdateReadingProgressRequest,
} from '@/features/library/models/types';
import {toAuthenticatedReaderResourceHtml} from '@/features/auth/models/authSession';
import {apiRequest} from '@/services/http/apiClient';
import {
  loadStaleWhileRevalidateRouteData,
  revalidateRouteData,
  writeRouteDataCache,
} from '@/services/library/routeDataCache';

export interface ReaderDocumentGateway {
  getReaderBook(bookId: string, options?: {chapterId?: string; signal?: AbortSignal}): Promise<ReaderBookPayload>;
  getReaderBookChapters(
    bookId: string,
    input: {chapterIds: string[]},
    options?: {signal?: AbortSignal},
  ): Promise<ReaderBookChaptersPayload>;
}

export interface ReaderGateway extends ReaderDocumentGateway {
  getNextSeriesBook(bookId: string, signal: AbortSignal): Promise<NextSeriesBook | null>;
  getMangaReaderBook(bookId: string, options?: {
    doublePageIncludesCover?: boolean;
    pageLayout?: MangaReaderResolvedPageLayout;
    pageTurnDirection?: MangaReaderPageTurnDirection;
    signal?: AbortSignal;
    volumeId?: string;
  }): Promise<MangaReaderPayload>;
  getReadingProgress(bookId: string): Promise<ReadingProgress | null>;
  refreshReadingProgress(bookId: string): Promise<ReadingProgress | null>;
  updateReadingProgress(bookId: string, input: UpdateReadingProgressRequest): Promise<ReadingProgress>;
}

export const readerGateway: ReaderGateway = {
  getNextSeriesBook(bookId, signal) {
    return apiRequest<NextSeriesBook | null>(`/api/books/${bookId}/next-book`, {signal});
  },
  async getMangaReaderBook(bookId, options) {
    const searchParams = new URLSearchParams();

    if (options?.volumeId) {
      searchParams.set('volume', options.volumeId);
    }

    if (options?.pageLayout) {
      searchParams.set('pageLayout', options.pageLayout);
    }

    if (options?.pageTurnDirection) {
      searchParams.set('pageTurnDirection', options.pageTurnDirection);
    }

    if (options?.doublePageIncludesCover) {
      searchParams.set('doublePageIncludesCover', 'true');
    }

    const query = searchParams.size > 0 ? `?${searchParams.toString()}` : '';

    return apiRequest<MangaReaderPayload>(`/api/books/${bookId}/manga/reader${query}`, {
      signal: options?.signal,
    });
  },

  async getReaderBook(bookId, options) {
    const searchParams = new URLSearchParams();

    if (options?.chapterId) {
      searchParams.set('chapter', options.chapterId);
    }

    const query = searchParams.size > 0 ? `?${searchParams.toString()}` : '';

    return toAuthenticatedReaderBookPayload(await apiRequest<ReaderBookPayload>(
      `/api/books/${bookId}/reader${query}`,
      {signal: options?.signal},
    ));
  },

  async getReaderBookChapters(bookId, input, options) {
    return toAuthenticatedReaderBookChaptersPayload(await apiRequest<ReaderBookChaptersPayload>(
      `/api/books/${bookId}/reader/chapters`,
      {
        body: JSON.stringify(input),
        method: 'POST',
        signal: options?.signal,
      },
    ));
  },

  async getReadingProgress(bookId) {
    return loadStaleWhileRevalidateRouteData(
      getReadingProgressCacheKey(bookId),
      () => apiRequest<ReadingProgress | null>(`/api/books/${bookId}/progress`),
    );
  },

  async refreshReadingProgress(bookId) {
    return revalidateRouteData(
      getReadingProgressCacheKey(bookId),
      () => apiRequest<ReadingProgress | null>(`/api/books/${bookId}/progress`),
    );
  },

  async updateReadingProgress(bookId, input) {
    const progress = await apiRequest<ReadingProgress>(`/api/books/${bookId}/progress`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    writeRouteDataCache(getReadingProgressCacheKey(bookId), progress);
    return progress;
  },
};

function getReadingProgressCacheKey(bookId: string) {
  return `reading-progress:${bookId}`;
}

function toAuthenticatedReaderBookPayload(payload: ReaderBookPayload): ReaderBookPayload {
  return {
    ...payload,
    chapterParagraphs: payload.chapterParagraphs.map(toAuthenticatedReaderResourceHtml),
  };
}

function toAuthenticatedReaderBookChaptersPayload(payload: ReaderBookChaptersPayload): ReaderBookChaptersPayload {
  return {
    ...payload,
    chapterContents: payload.chapterContents.map((chapterContent) => ({
      ...chapterContent,
      chapterParagraphs: chapterContent.chapterParagraphs.map(toAuthenticatedReaderResourceHtml),
    })),
  };
}
