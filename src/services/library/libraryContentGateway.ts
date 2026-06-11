import type {
  BookChaptersPayload,
  BookSearchResult,
  CoverPreviewBatch,
  CreateShelfRequest,
  DirectoryBrowseResult,
  LibraryCatalog,
  LibraryCatalogPayload,
  ScanShelfResult,
  Shelf,
  ShelfCollectionDetail,
  ShelfDto,
  UpdateShelfRequest,
  UploadedShelfFile,
  UploadPreviewCandidate,
  UploadPreviewPayload,
} from '@/features/library/models/types';
import {mapLibraryCatalogPayload} from '@/features/library/models/catalogMapper';
import {apiRequest} from '@/services/http/apiClient';

export interface LibraryContentGateway {
  addFavoriteBook(bookId: string): Promise<void>;
  browseDirectories(path: string): Promise<DirectoryBrowseResult>;
  createShelf(input: CreateShelfRequest): Promise<Shelf>;
  deleteBook(bookId: string, options: {deleteSourceFiles: boolean}): Promise<void>;
  deleteShelf(shelfId: string): Promise<void>;
  getBookChapters(bookId: string): Promise<BookChaptersPayload>;
  getCatalog(): Promise<LibraryCatalog>;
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
  removeFavoriteBook(bookId: string): Promise<void>;
  scanShelf(shelfId: string, options?: {notify?: boolean}): Promise<ScanShelfResult>;
  searchBooks(query: string, options?: {limit?: number}): Promise<BookSearchResult[]>;
  updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf>;
  uploadShelfFile(
    shelfId: string,
    file: File,
    options?: {deferScan?: boolean; relativePath?: string},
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

    async getCatalog() {
      const catalog = await apiRequest<LibraryCatalogPayload>('/api/catalog');

      return mapLibraryCatalogPayload(catalog);
    },

    async getShelfCollectionCoverPreviewBatch(shelfId, collectionId, options) {
      const query = toCoverBatchQuery(options);

      return apiRequest<CoverPreviewBatch>(
        `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}/covers${query}`,
      );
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

      return apiRequest<CoverPreviewBatch>(`/api/shelves/${shelfId}/covers${query}`);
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
      const uploadedFile = await apiRequest<UploadedShelfFile>(`/api/shelves/${shelfId}/upload`, {
        body: file,
        headers: {
          'Content-Type': 'application/octet-stream',
          ...(options?.deferScan ? {'X-Defer-Scan': 'true'} : {}),
          'X-Upload-Filename': encodeURIComponent(file.name),
          ...(options?.relativePath
            ? {'X-Upload-Path': encodeURIComponent(options.relativePath)}
            : {}),
        },
        method: 'POST',
      });

      clearShelfCollectionDetailCache();
      return uploadedFile;
    },
  };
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
