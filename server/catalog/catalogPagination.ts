import type {PaginatedCatalogPayload} from '../types.js';

export function paginateCatalogItems<T>(
  items: T[],
  requestedOffset: number,
  requestedLimit: number,
): PaginatedCatalogPayload<T> {
  const offset = Math.max(0, Math.trunc(requestedOffset));
  const limit = Math.min(Math.max(Math.trunc(requestedLimit), 1), 100);
  const pageItems = items.slice(offset, offset + limit);

  return {
    hasMore: offset + pageItems.length < items.length,
    items: pageItems,
    limit,
    offset,
    totalCount: items.length,
  };
}

export function compareCatalogLabels(left: string, right: string) {
  return left.localeCompare(right, undefined, {numeric: true, sensitivity: 'base'});
}
