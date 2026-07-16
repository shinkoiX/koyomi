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
  ShelfCollectionDetail,
} from '@/features/library/models/types';
import {mapLibraryCatalogPayload} from '@/features/library/models/catalogMapper';
import {apiRequest} from '@/services/http/apiClient';
import {readRouteDataCache, writeRouteDataCache} from '@/services/library/routeDataCache';

import type {CoverBatchOptions, PaginationOptions} from './gatewayQuery';
import {toCoverBatchQuery, toPaginationQuery} from './gatewayQuery';
import type {LibraryCollectionCache} from './libraryCollectionCache';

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
  getShelfCoverPreviewBatch(shelfId: string, options?: CoverBatchOptions): Promise<CoverPreviewBatch>;
  invalidateAllShelfCollectionDetails(): void;
  invalidateShelfCollectionDetails(shelfId: string): void;
  peekShelfCollectionDetail(shelfId: string, collectionId: string): ShelfCollectionDetail | null;
}

export function createCatalogGateway(
  collectionCache: LibraryCollectionCache,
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
      const cachedBatch = readRouteDataCache<CoverPreviewBatch>(cacheKey);

      if (cachedBatch) {
        return cachedBatch;
      }

      const batch = await request<CoverPreviewBatch>(
        `/api/shelves/${encodeURIComponent(shelfId)}/collections/${encodeURIComponent(collectionId)}/covers${query}`,
      );
      writeRouteDataCache(cacheKey, batch);
      return batch;
    },
    async getShelfCollectionDetail(shelfId, collectionId, options) {
      if (!options?.force) {
        const cachedDetail = collectionCache.get(shelfId, collectionId);

        if (cachedDetail) {
          return cachedDetail;
        }
      }

      const detail = await request<ShelfCollectionDetail>(
        `/api/shelves/${encodeURIComponent(shelfId)}/collections/${encodeURIComponent(collectionId)}`,
      );
      collectionCache.set(shelfId, collectionId, detail);
      return detail;
    },
    async getShelfCoverPreviewBatch(shelfId, options) {
      const query = toCoverBatchQuery(options);
      const cacheKey = `covers:shelf:${shelfId}:${query}`;
      const cachedBatch = readRouteDataCache<CoverPreviewBatch>(cacheKey);

      if (cachedBatch) {
        return cachedBatch;
      }

      const batch = await request<CoverPreviewBatch>(
        `/api/shelves/${encodeURIComponent(shelfId)}/covers${query}`,
      );
      writeRouteDataCache(cacheKey, batch);
      return batch;
    },
    invalidateAllShelfCollectionDetails() {
      collectionCache.clear();
    },
    invalidateShelfCollectionDetails(shelfId) {
      collectionCache.clearShelf(shelfId);
    },
    peekShelfCollectionDetail(shelfId, collectionId) {
      return collectionCache.get(shelfId, collectionId);
    },
  };
}
