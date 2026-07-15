import type {
  BookChaptersPayload,
  BookSearchResult,
  BookDetailPayload,
  CoverPreviewBatch,
  CreateShelfRequest,
  DirectoryBrowseResult,
  HomeCatalogPayload,
  LibraryBook,
  LibraryCatalogItem,
  LibraryCatalog,
  LibraryCatalogPayload,
  MangaVolumeCompletionScope,
  PaginatedCatalogPayload,
  ReadingBook,
  ScanShelfResult,
  Shelf,
  SettingsShelfCard,
  ShelfCatalogPayload,
  ShelfCollectionDetail,
  ShelfDto,
  UpdateShelfRequest,
  UploadedShelfFile,
  UploadPreviewCandidate,
  UploadPreviewPayload,
} from '@/features/library/models/types';
import {mapLibraryCatalogPayload} from '@/features/library/models/catalogMapper';
import {apiRequest} from '@/services/http/apiClient';
import {readRouteDataCache, writeRouteDataCache} from '@/services/library/routeDataCache';
import {uploadShelfFileRequest, type UploadShelfFileOptions} from '@/services/library/shelfFileUploadGateway';

export interface LibraryContentGateway {
  addFavoriteBook(bookId: string): Promise<void>;
  clearBookCompleted(bookId: string): Promise<void>;
  browseDirectories(path: string): Promise<DirectoryBrowseResult>;
  createShelf(input: CreateShelfRequest): Promise<Shelf>;
  deleteBook(bookId: string, options: {deleteSourceFiles: boolean}): Promise<void>;
  deleteShelf(shelfId: string): Promise<void>;
  getBookChapters(bookId: string): Promise<BookChaptersPayload>;
  getBookDetail(bookId: string): Promise<BookDetailPayload>;
  getCatalog(): Promise<LibraryCatalog>;
  getCurrentReadingBook(): Promise<ReadingBook | null>;
  getFavoriteCatalogPage(options?: {offset?: number; limit?: number}): Promise<PaginatedCatalogPayload<LibraryBook>>;
  getHomeCatalog(): Promise<HomeCatalogPayload>;
  getLibraryCatalogPage(options?: {offset?: number; limit?: number}): Promise<PaginatedCatalogPayload<LibraryCatalogItem>>;
  getSettingsShelfCards(): Promise<SettingsShelfCard[]>;
  getShelfCatalogPage(shelfId: string, options?: {offset?: number; limit?: number}): Promise<ShelfCatalogPayload>;
  getShelfCollectionCoverPreviewBatch(
    shelfId: string,
    collectionId: string,
    options?: {count?: number},
  ): Promise<CoverPreviewBatch>;
  getShelfCollectionDetail(
    shelfId: string,
    collectionId: string,
    options?: {force?: boolean},
  ): Promise<ShelfCollectionDetail>;
  getShelfCoverPreviewBatch(
    shelfId: string,
    options?: {count?: number; excludedCovers?: string[]},
  ): Promise<CoverPreviewBatch>;
  peekShelfCollectionDetail(shelfId: string, collectionId: string): ShelfCollectionDetail | null;
  previewShelfUploads(shelfId: string, items: UploadPreviewCandidate[]): Promise<UploadPreviewPayload>;
  markBookCompleted(bookId: string): Promise<void>;
  markMangaVolumesCompleted(
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
  ): Promise<void>;
  clearMangaVolumesCompleted(
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
  ): Promise<void>;
  removeFavoriteBook(bookId: string): Promise<void>;
  scanShelf(shelfId: string, options?: {notify?: boolean}): Promise<ScanShelfResult>;
  searchBooks(query: string, options?: {limit?: number}): Promise<BookSearchResult[]>;
  updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf>;
  uploadShelfFile(
    shelfId: string,
    file: File,
    options?: UploadShelfFileOptions,
  ): Promise<UploadedShelfFile>;
}

export function createLibraryContentGateway(): LibraryContentGateway {
  const shelfCollectionDetailCache = new Map<string, ShelfCollectionDetail>();

  function clearShelfCollectionDetailCache() {
    shelfCollectionDetailCache.clear();
  }

  return {
    async addFavoriteBook(bookId) {
      await apiRequest(`/api/books/${bookId}/favorite`, {
        method: 'PUT',
      });
    },

    async clearBookCompleted(bookId) {
      await apiRequest(`/api/books/${bookId}/completion`, {
        method: 'DELETE',
      });
    },

    async clearMangaVolumesCompleted(bookId, volumeId, scope) {
      await apiRequest(
        `/api/books/${encodeURIComponent(bookId)}/manga/volumes/${encodeURIComponent(volumeId)}/completion`,
        {
          body: JSON.stringify({scope}),
          method: 'DELETE',
        },
      );
    },

    async browseDirectories(path) {
      const searchParams = new URLSearchParams();

      if (path) {
        searchParams.set('path', path);
      }

      return apiRequest<DirectoryBrowseResult>(`/api/directories?${searchParams.toString()}`);
    },

    async createShelf(input) {
      const shelf = await apiRequest<ShelfDto>('/api/shelves', {
        body: JSON.stringify(input),
        method: 'POST',
      });

      clearShelfCollectionDetailCache();
      return shelf;
    },

    async deleteBook(bookId, options) {
      await apiRequest(`/api/books/${bookId}`, {
        body: JSON.stringify(options),
        method: 'DELETE',
      });

      clearShelfCollectionDetailCache();
    },

    async deleteShelf(shelfId) {
      await apiRequest(`/api/shelves/${shelfId}`, {
        method: 'DELETE',
      });

      clearShelfCollectionDetailCache();
    },

    async getBookChapters(bookId) {
      return apiRequest<BookChaptersPayload>(`/api/books/${bookId}/chapters`);
    },

    async getBookDetail(bookId) {
      return apiRequest<BookDetailPayload>(`/api/books/${bookId}`);
    },

    async getCatalog() {
      const catalog = await apiRequest<LibraryCatalogPayload>('/api/catalog');

      return mapLibraryCatalogPayload(catalog);
    },

    async getCurrentReadingBook() {
      return apiRequest<ReadingBook | null>('/api/catalog/current-reading');
    },

    async getFavoriteCatalogPage(options) {
      return apiRequest<PaginatedCatalogPayload<LibraryBook>>(`/api/catalog/favorites${toPaginationQuery(options)}`);
    },

    async getHomeCatalog() {
      return apiRequest<HomeCatalogPayload>('/api/catalog/home');
    },

    async getLibraryCatalogPage(options) {
      return apiRequest<PaginatedCatalogPayload<LibraryCatalogItem>>(`/api/catalog/library${toPaginationQuery(options)}`);
    },

    async getSettingsShelfCards() {
      return apiRequest<SettingsShelfCard[]>('/api/catalog/settings/shelves');
    },

    async getShelfCatalogPage(shelfId, options) {
      return apiRequest<ShelfCatalogPayload>(`/api/shelves/${shelfId}/catalog${toPaginationQuery(options)}`);
    },

    async getShelfCollectionCoverPreviewBatch(shelfId, collectionId, options) {
      const query = toCoverBatchQuery(options);
      const cacheKey = `covers:collection:${shelfId}:${collectionId}:${query}`;
      const cachedBatch = readRouteDataCache<CoverPreviewBatch>(cacheKey);

      if (cachedBatch) {
        return cachedBatch;
      }

      const batch = await apiRequest<CoverPreviewBatch>(
        `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}/covers${query}`,
      );

      writeRouteDataCache(cacheKey, batch);
      return batch;
    },

    async getShelfCollectionDetail(shelfId, collectionId, options) {
      const cacheKey = toShelfCollectionCacheKey(shelfId, collectionId);

      if (!options?.force) {
        const cachedDetail = shelfCollectionDetailCache.get(cacheKey);

        if (cachedDetail) {
          return cachedDetail;
        }
      }

      const detail = await apiRequest<ShelfCollectionDetail>(
        `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}`,
      );

      shelfCollectionDetailCache.set(cacheKey, detail);
      return detail;
    },

    async getShelfCoverPreviewBatch(shelfId, options) {
      const query = toCoverBatchQuery(options);
      const cacheKey = `covers:shelf:${shelfId}:${query}`;
      const cachedBatch = readRouteDataCache<CoverPreviewBatch>(cacheKey);

      if (cachedBatch) {
        return cachedBatch;
      }

      const batch = await apiRequest<CoverPreviewBatch>(`/api/shelves/${shelfId}/covers${query}`);

      writeRouteDataCache(cacheKey, batch);
      return batch;
    },

    peekShelfCollectionDetail(shelfId, collectionId) {
      return shelfCollectionDetailCache.get(toShelfCollectionCacheKey(shelfId, collectionId)) ?? null;
    },

    async previewShelfUploads(shelfId, items) {
      return apiRequest<UploadPreviewPayload>(`/api/shelves/${shelfId}/upload/preview`, {
        body: JSON.stringify({items}),
        method: 'POST',
      });
    },

    async markBookCompleted(bookId) {
      await apiRequest(`/api/books/${bookId}/completion`, {
        method: 'PUT',
      });
    },

    async markMangaVolumesCompleted(bookId, volumeId, scope) {
      await apiRequest(
        `/api/books/${encodeURIComponent(bookId)}/manga/volumes/${encodeURIComponent(volumeId)}/completion`,
        {
          body: JSON.stringify({scope}),
          method: 'PUT',
        },
      );
    },

    async removeFavoriteBook(bookId) {
      await apiRequest(`/api/books/${bookId}/favorite`, {
        method: 'DELETE',
      });
    },

    async scanShelf(shelfId, options) {
      const query = options?.notify === false ? '?notify=false' : '';
      const result = await apiRequest<ScanShelfResult>(`/api/shelves/${shelfId}/scan${query}`, {
        method: 'POST',
      });

      clearShelfCollectionDetailCache();
      return result;
    },

    async searchBooks(query, options) {
      const searchParams = new URLSearchParams({q: query});

      if (options?.limit !== undefined) {
        searchParams.set('limit', String(options.limit));
      }

      return apiRequest<BookSearchResult[]>(`/api/books/search?${searchParams.toString()}`);
    },

    async updateShelf(shelfId, input) {
      const shelf = await apiRequest<ShelfDto>(`/api/shelves/${shelfId}`, {
        body: JSON.stringify(input),
        method: 'PUT',
      });

      clearShelfCollectionDetailCache();
      return shelf;
    },

    async uploadShelfFile(shelfId, file, options) {
      const uploadedFile = await uploadShelfFileRequest(shelfId, file, options);

      clearShelfCollectionDetailCache();
      return uploadedFile;
    },
  };
}

function toPaginationQuery(options: {offset?: number; limit?: number} | undefined) {
  if (options?.offset === undefined && options?.limit === undefined) {
    return '';
  }

  const searchParams = new URLSearchParams();

  if (options?.offset !== undefined) {
    searchParams.set('offset', String(options.offset));
  }

  if (options?.limit !== undefined) {
    searchParams.set('limit', String(options.limit));
  }

  return `?${searchParams.toString()}`;
}

function toShelfCollectionCacheKey(shelfId: string, collectionId: string) {
  return `${shelfId}::${collectionId}`;
}

function toCoverBatchQuery(options: {count?: number; excludedCovers?: string[]} | undefined) {
  if (options?.count === undefined && !options?.excludedCovers?.length) {
    return '';
  }

  const searchParams = new URLSearchParams();

  if (options?.count !== undefined) {
    searchParams.set('count', String(options.count));
  }

  for (const cover of options?.excludedCovers ?? []) {
    searchParams.append('excludeCover', cover);
  }

  return `?${searchParams.toString()}`;
}
