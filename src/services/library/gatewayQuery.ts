export interface PaginationOptions {
  limit?: number;
  offset?: number;
}

export interface CoverBatchOptions {
  count?: number;
  excludedCovers?: string[];
}

export function toPaginationQuery(options: PaginationOptions | undefined) {
  if (options?.offset === undefined && options?.limit === undefined) {
    return '';
  }

  const searchParams = new URLSearchParams();

  if (options.offset !== undefined) {
    searchParams.set('offset', String(options.offset));
  }

  if (options.limit !== undefined) {
    searchParams.set('limit', String(options.limit));
  }

  return `?${searchParams.toString()}`;
}

export function toCoverBatchQuery(options: CoverBatchOptions | undefined) {
  if (options?.count === undefined && !options?.excludedCovers?.length) {
    return '';
  }

  const searchParams = new URLSearchParams();

  if (options.count !== undefined) {
    searchParams.set('count', String(options.count));
  }

  for (const cover of options.excludedCovers ?? []) {
    searchParams.append('excludeCover', cover);
  }

  return `?${searchParams.toString()}`;
}
