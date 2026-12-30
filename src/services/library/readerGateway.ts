import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import type {
  MangaReaderPayload,
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
  ReaderBookChaptersPayload,
  ReaderBookPayload,
  ReaderBootstrapPayload,
  ReadingProgress,
  SeriesResumeTarget,
  UpdateReadingProgressRequest,
} from '@/features/library/models/types';
import {toAuthenticatedReaderResourceHtml} from '@/features/auth/models/authSession';
import {apiRequest} from '@/services/http/apiClient';
import {
  loadStaleWhileRevalidateRouteData,
  readRouteDataCacheEntry,
  revalidateRouteData,
  writeRouteDataCache,
} from '@/services/library/routeDataCache';

const freshBootstrapProgressWindowMs = 5_000;
const freshBootstrapProgressByBookId = new Map<string, number>();

export interface ReaderBootstrapQueryOptions {
  chapterId?: string;
  doublePageIncludesCover?: boolean;
  pageLayout?: MangaReaderResolvedPageLayout;
  pageTurnDirection?: MangaReaderPageTurnDirection;
  resolveSeries?: boolean;
  signal?: AbortSignal;
  viewportWidth?: number;
  volumeId?: string;
}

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
  getPreviousSeriesBook(bookId: string, signal: AbortSignal): Promise<NextSeriesBook | null>;
  getSeriesResumeTarget(bookId: string, signal?: AbortSignal): Promise<SeriesResumeTarget>;
  getReaderBootstrap(bookId: string, options?: ReaderBootstrapQueryOptions): Promise<ReaderBootstrapPayload>;
  getMangaReaderBook(bookId: string, options?: {
    doublePageIncludesCover?: boolean;
    pageLayout?: MangaReaderResolvedPageLayout;
    pageTurnDirection?: MangaReaderPageTurnDirection;
    signal?: AbortSignal;
    volumeId?: string;
  }): Promise<MangaReaderPayload>;
  getReadingProgress(bookId: string): Promise<ReadingProgress | null>;
  loadInitialReadingProgress(bookId: string): Promise<ReadingProgress | null>;
  refreshReadingProgress(bookId: string): Promise<ReadingProgress | null>;
  seedReadingProgressFromBootstrap(bookId: string, progress: ReadingProgress | null): void;
  updateReadingProgress(bookId: string, input: UpdateReadingProgressRequest): Promise<ReadingProgress>;
}

export const readerGateway: ReaderGateway = {
  getNextSeriesBook(bookId, signal) {
    return apiRequest<NextSeriesBook | null>(`/api/books/${bookId}/next-book`, {signal});
  },
  getPreviousSeriesBook(bookId, signal) {
    return apiRequest<NextSeriesBook | null>(`/api/books/${bookId}/previous-book`, {signal});
  },
  getSeriesResumeTarget(bookId, signal) {
    return apiRequest<SeriesResumeTarget>(`/api/books/${encodeURIComponent(bookId)}/resume-target`, {signal});
  },
  async getReaderBootstrap(bookId, options) {
    const searchParams = new URLSearchParams();

    if (options?.resolveSeries) {
      searchParams.set('resolveSeries', 'true');
    }
    if (options?.chapterId) {
      searchParams.set('chapter', options.chapterId);
    }
    if (options?.volumeId) {
      searchParams.set('volume', options.volumeId);
    }
    if (options?.pageLayout) {
      searchParams.set('pageLayout', options.pageLayout);
    }
    if (options?.pageTurnDirection) {
      searchParams.set('pageTurnDirection', options.pageTurnDirection);
    }
    if (options?.doublePageIncludesCover !== undefined) {
      searchParams.set('doublePageIncludesCover', String(options.doublePageIncludesCover));
    }
    if (options?.viewportWidth && Number.isFinite(options.viewportWidth) && options.viewportWidth > 0) {
      searchParams.set('viewportWidth', String(Math.round(options.viewportWidth)));
    }

    const query = searchParams.size > 0 ? `?${searchParams.toString()}` : '';
    const payload = await apiRequest<ReaderBootstrapPayload>(
      `/api/books/${encodeURIComponent(bookId)}/reader/bootstrap${query}`,
      {signal: options?.signal},
    );

    return 'chapterParagraphs' in payload.reader
      ? {
        ...payload,
        reader: toAuthenticatedReaderBookPayload(payload.reader),
      }
      : payload;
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

  async loadInitialReadingProgress(bookId) {
    const seededAt = freshBootstrapProgressByBookId.get(bookId);

    if (seededAt !== undefined && Date.now() - seededAt <= freshBootstrapProgressWindowMs) {
      freshBootstrapProgressByBookId.delete(bookId);
      const cached = readRouteDataCacheEntry<ReadingProgress | null>(getReadingProgressCacheKey(bookId));
      if (cached) {
        return cached.data;
      }
    }

    return readerGateway.refreshReadingProgress(bookId);
  },

  async refreshReadingProgress(bookId) {
    freshBootstrapProgressByBookId.delete(bookId);
    return revalidateRouteData(
      getReadingProgressCacheKey(bookId),
      () => apiRequest<ReadingProgress | null>(`/api/books/${bookId}/progress`),
    );
  },

  seedReadingProgressFromBootstrap(bookId, progress) {
    writeRouteDataCache(getReadingProgressCacheKey(bookId), progress);
    freshBootstrapProgressByBookId.set(bookId, Date.now());
  },

  async updateReadingProgress(bookId, input) {
    freshBootstrapProgressByBookId.delete(bookId);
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
