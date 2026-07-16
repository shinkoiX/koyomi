import type {
  CreateShelfRequest,
  DirectoryBrowseResult,
  ScanShelfResult,
  Shelf,
  ShelfDto,
  UpdateShelfRequest,
  UploadedShelfFile,
  UploadPreviewCandidate,
  UploadPreviewPayload,
} from '@/features/library/models/types';
import {mapShelfDto} from '@/features/library/models/catalogMapper';
import {apiRequest} from '@/services/http/apiClient';
import {
  uploadShelfFileRequest,
  type UploadShelfFileOptions,
} from '@/services/library/shelfFileUploadGateway';

type ApiRequester = typeof apiRequest;

export interface ShelfGateway {
  browseDirectories(path: string): Promise<DirectoryBrowseResult>;
  createShelf(input: CreateShelfRequest): Promise<Shelf>;
  deleteShelf(shelfId: string): Promise<void>;
  previewShelfUploads(shelfId: string, items: UploadPreviewCandidate[]): Promise<UploadPreviewPayload>;
  scanShelf(shelfId: string, options?: {notify?: boolean}): Promise<ScanShelfResult>;
  updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf>;
  uploadShelfFile(
    shelfId: string,
    file: File,
    options?: UploadShelfFileOptions,
  ): Promise<UploadedShelfFile>;
}

export function createShelfGateway(
  request: ApiRequester = apiRequest,
): ShelfGateway {
  return {
    async browseDirectories(path) {
      const searchParams = new URLSearchParams();

      if (path) {
        searchParams.set('path', path);
      }

      return request<DirectoryBrowseResult>(`/api/directories?${searchParams.toString()}`);
    },
    async createShelf(input) {
      const shelf = await request<ShelfDto>('/api/shelves', {
        body: JSON.stringify(input),
        method: 'POST',
      });
      return mapShelfDto(shelf);
    },
    async deleteShelf(shelfId) {
      await request(`/api/shelves/${encodeURIComponent(shelfId)}`, {method: 'DELETE'});
    },
    async previewShelfUploads(shelfId, items) {
      return request<UploadPreviewPayload>(
        `/api/shelves/${encodeURIComponent(shelfId)}/upload/preview`,
        {
          body: JSON.stringify({items}),
          method: 'POST',
        },
      );
    },
    async scanShelf(shelfId, options) {
      const query = options?.notify === false ? '?notify=false' : '';
      const result = await request<ScanShelfResult>(
        `/api/shelves/${encodeURIComponent(shelfId)}/scan${query}`,
        {method: 'POST'},
      );
      return result;
    },
    async updateShelf(shelfId, input) {
      const shelf = await request<ShelfDto>(`/api/shelves/${encodeURIComponent(shelfId)}`, {
        body: JSON.stringify(input),
        method: 'PUT',
      });
      return mapShelfDto(shelf);
    },
    async uploadShelfFile(shelfId, file, options) {
      const uploadedFile = await uploadShelfFileRequest(shelfId, file, options);
      return uploadedFile;
    },
  };
}
