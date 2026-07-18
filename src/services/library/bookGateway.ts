import type {
  BookChaptersPayload,
  BookDetailPayload,
  BookSearchResult,
  MangaVolumeCompletionScope,
} from '@/features/library/models/types';
import {apiRequest} from '@/services/http/apiClient';

type ApiRequester = typeof apiRequest;

export interface BookGateway {
  addFavoriteBook(bookId: string): Promise<void>;
  clearBookCompleted(bookId: string): Promise<void>;
  clearMangaVolumesCompleted(
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
  ): Promise<void>;
  deleteBook(bookId: string, options: {deleteSourceFiles: boolean}): Promise<void>;
  downloadBook(bookId: string): void;
  downloadMangaVolume(bookId: string, volumeId: string): void;
  getBookChapters(bookId: string): Promise<BookChaptersPayload>;
  getBookDetail(bookId: string): Promise<BookDetailPayload>;
  markBookCompleted(bookId: string): Promise<void>;
  markMangaVolumesCompleted(
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
  ): Promise<void>;
  removeFavoriteBook(bookId: string): Promise<void>;
  searchBooks(query: string, options?: {limit?: number}): Promise<BookSearchResult[]>;
}

export function createBookGateway(
  request: ApiRequester = apiRequest,
): BookGateway {
  return {
    async addFavoriteBook(bookId) {
      await request(`/api/books/${encodeURIComponent(bookId)}/favorite`, {method: 'PUT'});
    },
    async clearBookCompleted(bookId) {
      await request(`/api/books/${encodeURIComponent(bookId)}/completion`, {method: 'DELETE'});
    },
    async clearMangaVolumesCompleted(bookId, volumeId, scope) {
      await updateMangaVolumeCompletion(request, bookId, volumeId, scope, 'DELETE');
    },
    async deleteBook(bookId, options) {
      await request(`/api/books/${encodeURIComponent(bookId)}`, {
        body: JSON.stringify(options),
        method: 'DELETE',
      });
    },
    downloadBook(bookId) {
      startBrowserDownload(`/api/books/${encodeURIComponent(bookId)}/download`);
    },
    downloadMangaVolume(bookId, volumeId) {
      startBrowserDownload(
        `/api/books/${encodeURIComponent(bookId)}/manga/volumes/${encodeURIComponent(volumeId)}/download`,
      );
    },
    async getBookChapters(bookId) {
      return request<BookChaptersPayload>(`/api/books/${encodeURIComponent(bookId)}/chapters`);
    },
    async getBookDetail(bookId) {
      return request<BookDetailPayload>(`/api/books/${encodeURIComponent(bookId)}`);
    },
    async markBookCompleted(bookId) {
      await request(`/api/books/${encodeURIComponent(bookId)}/completion`, {method: 'PUT'});
    },
    async markMangaVolumesCompleted(bookId, volumeId, scope) {
      await updateMangaVolumeCompletion(request, bookId, volumeId, scope, 'PUT');
    },
    async removeFavoriteBook(bookId) {
      await request(`/api/books/${encodeURIComponent(bookId)}/favorite`, {method: 'DELETE'});
    },
    async searchBooks(query, options) {
      const searchParams = new URLSearchParams({q: query});

      if (options?.limit !== undefined) {
        searchParams.set('limit', String(options.limit));
      }

      return request<BookSearchResult[]>(`/api/books/search?${searchParams.toString()}`);
    },
  };
}

function startBrowserDownload(downloadUrl: string) {
  const downloadLink = document.createElement('a');
  downloadLink.href = downloadUrl;
  downloadLink.click();
}

async function updateMangaVolumeCompletion(
  request: ApiRequester,
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
  method: 'DELETE' | 'PUT',
) {
  await request(
    `/api/books/${encodeURIComponent(bookId)}/manga/volumes/${encodeURIComponent(volumeId)}/completion`,
    {
      body: JSON.stringify({scope}),
      method,
    },
  );
}
