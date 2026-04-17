import type {
  CreateShelfRequest,
  DirectoryBrowseResult,
  LibraryCatalog,
  LibraryCatalogPayload,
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
  getShelfCollectionDetail(shelfId: string, collectionId: string): Promise<ShelfCollectionDetail>;
  scanShelf(shelfId: string): Promise<ScanShelfResult>;
  uploadShelfFile(
    shelfId: string,
    file: File,
    options?: {relativePath?: string},
  ): Promise<UploadedShelfFile>;
  updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf>;
}

class ApiLibraryGateway implements LibraryGateway {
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

  async createShelf(input: CreateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>('/api/shelves', {
      body: JSON.stringify(input),
      method: 'POST',
    });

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
    return apiRequest<ScanShelfResult>(`/api/shelves/${shelfId}/scan`, {
      method: 'POST',
    });
  }

  async getShelfCollectionDetail(shelfId: string, collectionId: string): Promise<ShelfCollectionDetail> {
    return apiRequest<ShelfCollectionDetail>(
      `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}`,
    );
  }

  async updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>(`/api/shelves/${shelfId}`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    return mapShelfDto(shelf);
  }

  async deleteShelf(shelfId: string): Promise<void> {
    await apiRequest(`/api/shelves/${shelfId}`, {
      method: 'DELETE',
    });
  }
}

export const libraryGateway: LibraryGateway = new ApiLibraryGateway();

function mapShelfDto(shelf: ShelfDto): Shelf {
  return shelf;
}
