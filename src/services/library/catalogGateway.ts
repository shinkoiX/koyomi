import type {
  CoverPreviewBatch,
  HomeCatalogPayload,
  LibraryBook,
  LibraryCatalog,
  LibraryCatalogItem,
  LibraryCatalogPayload,
  PaginatedCatalogPayload,
  ReadingBook,
  SettingsShelfCard,
  ShelfCatalogPayload,
  ShelfCoverCollage,
  ShelfCollectionDetail,
} from '@/features/library/models/types';
import {mapLibraryCatalogPayload} from '@/features/library/models/catalogMapper';
import {apiRequest} from '@/services/http/apiClient';
import {
  loadRouteData,
  readRouteDataCache,
} from '@/services/library/routeDataCache';

import type {
  CoverBatchOptions,
  PaginationOptions,
  ShelfCoverCollageOptions,
} from './gatewayQuery';
import {
  toCoverBatchQuery,
  toPaginationQuery,
  toShelfCoverCollageQuery,
} from './gatewayQuery';
type ApiRequester = typeof apiRequest;

export interface CatalogGateway {
  getCatalog(): Promise<LibraryCatalog>;
  getCurrentReadingBook(): Promise<ReadingBook | null>;
  getFavoriteCatalogPage(options?: PaginationOptions): Promise<PaginatedCatalogPayload<LibraryBook>>;
  getHomeCatalog(): Promise<HomeCatalogPayload>;
  getLibraryCatalogPage(options?: PaginationOptions): Promise<PaginatedCatalogPayload<LibraryCatalogItem>>;
  getSettingsShelfCards(): Promise<SettingsShelfCard[]>;
  getShelfCatalogPage(shelfId: string, options?: PaginationOptions): Promise<ShelfCatalogPayload>;
  getShelfCollectionCoverPreviewBatch(
    shelfId: string,
    collectionId: string,
    options?: Pick<CoverBatchOptions, 'count'>,
  ): Promise<CoverPreviewBatch>;
  getShelfCollectionDetail(
    shelfId: string,
    collectionId: string,
    options?: {force?: boolean},
  ): Promise<ShelfCollectionDetail>;
  getShelfCoverCollage(
    shelfId: string,
    options: ShelfCoverCollageOptions,
  ): Promise<ShelfCoverCollage>;
  peekShelfCollectionDetail(shelfId: string, collectionId: string): ShelfCollectionDetail | null;
}

export function createCatalogGateway(
  request: ApiRequester = apiRequest,
): CatalogGateway {
  return {
    async getCatalog() {
      return mapLibraryCatalogPayload(await request<LibraryCatalogPayload>('/api/catalog'));
    },
    async getCurrentReadingBook() {
      return request<ReadingBook | null>('/api/catalog/current-reading');
    },
    async getFavoriteCatalogPage(options) {
      return request<PaginatedCatalogPayload<LibraryBook>>(
        `/api/catalog/favorites${toPaginationQuery(options)}`,
      );
    },
    async getHomeCatalog() {
      return request<HomeCatalogPayload>('/api/catalog/home');
    },
    async getLibraryCatalogPage(options) {
      return request<PaginatedCatalogPayload<LibraryCatalogItem>>(
        `/api/catalog/library${toPaginationQuery(options)}`,
      );
    },
    async getSettingsShelfCards() {
      return request<SettingsShelfCard[]>('/api/catalog/settings/shelves');
    },
    async getShelfCatalogPage(shelfId, options) {
      return request<ShelfCatalogPayload>(
        `/api/shelves/${encodeURIComponent(shelfId)}/catalog${toPaginationQuery(options)}`,
      );
    },
    async getShelfCollectionCoverPreviewBatch(shelfId, collectionId, options) {
      const query = toCoverBatchQuery(options);
      const cacheKey = `covers:collection:${shelfId}:${collectionId}:${query}`;
      return loadRouteData(
        cacheKey,
        () => request<CoverPreviewBatch>(
          `/api/shelves/${encodeURIComponent(shelfId)}/collections/${encodeURIComponent(collectionId)}/covers${query}`,
        ),
      );
    },
    async getShelfCollectionDetail(shelfId, collectionId, options) {
      const cacheKey = toShelfCollectionCacheKey(shelfId, collectionId);
      return loadRouteData(
        cacheKey,
        () => request<ShelfCollectionDetail>(
          `/api/shelves/${encodeURIComponent(shelfId)}/collections/${encodeURIComponent(collectionId)}`,
        ),
        {force: options?.force},
      );
    },
    async getShelfCoverCollage(shelfId, options) {
      const query = toShelfCoverCollageQuery(options);
      const cacheKey = `collage:shelf:${shelfId}:${query}`;
      return loadRouteData(
        cacheKey,
        () => request<ShelfCoverCollage>(
          `/api/shelves/${encodeURIComponent(shelfId)}/cover-collage${query}`,
        ),
      );
    },
    peekShelfCollectionDetail(shelfId, collectionId) {
      return readRouteDataCache<ShelfCollectionDetail>(
        toShelfCollectionCacheKey(shelfId, collectionId),
      );
    },
  };
}

function toShelfCollectionCacheKey(shelfId: string, collectionId: string) {
  return `collection:${shelfId}:${collectionId}`;
}
