import type {
  CreateShelfRequest,
  DirectoryBrowseResult,
  LibraryCatalog,
  LibraryCatalogPayload,
  ReaderBookPayload,
  ReaderCacheSettings,
  ScanShelfResult,
  ShelfCollectionDetail,
  Shelf,
  ShelfDto,
  UploadedShelfFile,
  UpdateShelfRequest,
} from '@/features/library/models/types';

import {
  bookVolumes,
  currentlyReading,
  mockChapter,
  mockToc,
  recentlyAdded,
} from '@/features/library/mocks/libraryData';
import {apiRequest} from '@/services/http/apiClient';

export interface LibraryGateway {
  browseDirectories(path: string): Promise<DirectoryBrowseResult>;
  createShelf(input: CreateShelfRequest): Promise<Shelf>;
  deleteShelf(shelfId: string): Promise<void>;
  getCatalog(): Promise<LibraryCatalog>;
  getReaderBook(bookId: string, options?: {chapterId?: string}): Promise<ReaderBookPayload>;
  getReaderCacheSettings(): Promise<ReaderCacheSettings>;
  getShelfCollectionDetail(
    shelfId: string,
    collectionId: string,
    options?: {force?: boolean},
  ): Promise<ShelfCollectionDetail>;
  peekShelfCollectionDetail(shelfId: string, collectionId: string): ShelfCollectionDetail | null;
  scanShelf(shelfId: string): Promise<ScanShelfResult>;
  uploadShelfFile(
    shelfId: string,
    file: File,
    options?: {relativePath?: string},
  ): Promise<UploadedShelfFile>;
  updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf>;
  updateReaderCacheSettings(input: ReaderCacheSettings): Promise<ReaderCacheSettings>;
}

class ApiLibraryGateway implements LibraryGateway {
  private readonly shelfCollectionDetailCache = new Map<string, ShelfCollectionDetail>();

  async browseDirectories(path: string): Promise<DirectoryBrowseResult> {
    const searchParams = new URLSearchParams();

    if (path) {
      searchParams.set('path', path);
    }

    return apiRequest<DirectoryBrowseResult>(`/api/directories?${searchParams.toString()}`);
  }

  async getCatalog(): Promise<LibraryCatalog> {
    const catalog = await apiRequest<LibraryCatalogPayload>('/api/catalog');

    return {
      bookVolumes,
      currentlyReading,
      mockChapter,
      mockToc,
      recentlyAdded: catalog.recentlyAdded.length > 0 ? catalog.recentlyAdded : recentlyAdded,
      shelfCollectionsByShelfId: catalog.shelfCollectionsByShelfId,
      shelfBooksByShelfId: catalog.shelfBooksByShelfId,
      shelfStandaloneBooksByShelfId: catalog.shelfStandaloneBooksByShelfId,
      shelves: catalog.shelves.map(mapShelfDto),
    };
  }

  async getReaderBook(bookId: string, options?: {chapterId?: string}): Promise<ReaderBookPayload> {
    const searchParams = new URLSearchParams();

    if (options?.chapterId) {
      searchParams.set('chapter', options.chapterId);
    }

    const query = searchParams.size > 0 ? `?${searchParams.toString()}` : '';
    return apiRequest<ReaderBookPayload>(`/api/books/${bookId}/reader${query}`);
  }

  async getReaderCacheSettings(): Promise<ReaderCacheSettings> {
    return apiRequest<ReaderCacheSettings>('/api/settings/reader-cache');
  }

  async createShelf(input: CreateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>('/api/shelves', {
      body: JSON.stringify(input),
      method: 'POST',
    });

    this.clearShelfCollectionDetailCache();
    return mapShelfDto(shelf);
  }

  async uploadShelfFile(
    shelfId: string,
    file: File,
    options?: {relativePath?: string},
  ): Promise<UploadedShelfFile> {
    return apiRequest<UploadedShelfFile>(`/api/shelves/${shelfId}/upload`, {
      body: file,
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Upload-Filename': encodeURIComponent(file.name),
        ...(options?.relativePath
          ? {'X-Upload-Path': encodeURIComponent(options.relativePath)}
          : {}),
      },
      method: 'POST',
    });
  }

  async scanShelf(shelfId: string): Promise<ScanShelfResult> {
    const result = await apiRequest<ScanShelfResult>(`/api/shelves/${shelfId}/scan`, {
      method: 'POST',
    });

    this.clearShelfCollectionDetailCache();
    return result;
  }

  async getShelfCollectionDetail(
    shelfId: string,
    collectionId: string,
    options?: {force?: boolean},
  ): Promise<ShelfCollectionDetail> {
    const cacheKey = toShelfCollectionCacheKey(shelfId, collectionId);

    if (!options?.force) {
      const cachedDetail = this.shelfCollectionDetailCache.get(cacheKey);

      if (cachedDetail) {
        return cachedDetail;
      }
    }

    const detail = await apiRequest<ShelfCollectionDetail>(
      `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}`,
    );

    this.shelfCollectionDetailCache.set(cacheKey, detail);
    return detail;
  }

  async updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>(`/api/shelves/${shelfId}`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    this.clearShelfCollectionDetailCache();
    return mapShelfDto(shelf);
  }

  async updateReaderCacheSettings(input: ReaderCacheSettings): Promise<ReaderCacheSettings> {
    return apiRequest<ReaderCacheSettings>('/api/settings/reader-cache', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async deleteShelf(shelfId: string): Promise<void> {
    await apiRequest(`/api/shelves/${shelfId}`, {
      method: 'DELETE',
    });

    this.clearShelfCollectionDetailCache();
  }

  peekShelfCollectionDetail(shelfId: string, collectionId: string) {
    return this.shelfCollectionDetailCache.get(toShelfCollectionCacheKey(shelfId, collectionId)) ?? null;
  }

  private clearShelfCollectionDetailCache() {
    this.shelfCollectionDetailCache.clear();
  }
}

export const libraryGateway: LibraryGateway = new ApiLibraryGateway();

function mapShelfDto(shelf: ShelfDto): Shelf {
  return shelf;
}

function toShelfCollectionCacheKey(shelfId: string, collectionId: string) {
  return `${shelfId}::${collectionId}`;
}
