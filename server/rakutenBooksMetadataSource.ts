import {getRakutenBooksConfig, rakutenBooksPluginId} from './pluginConfigRepository.js';
import {createLogger} from './logger.js';
import type {CatalogBookRecord, MetadataBookItemRecord} from './types.js';

export interface RakutenBooksMatch {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: MetadataBookItemRecord['currentMetadata'];
}

interface RakutenBookItem {
  author?: string;
  isbn?: string;
  itemCaption?: string;
  itemUrl?: string;
  publisherName?: string;
  salesDate?: string;
  title?: string;
}

interface RakutenBookSearchResponse {
  Items?: RakutenBookItem[];
}

const defaultRakutenBooksSearchUrl = 'https://openapi.rakuten.co.jp/services/api/BooksBook/Search/20170404';
const defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const rakutenRequestIntervalMs = 500;
const rakutenRetryBackoffMs = [750, 1500, 3000] as const;
const rakutenBooksLogger = createLogger({component: 'rakutenBooksMetadataSource'});
let rakutenRequestQueue = Promise.resolve();
let nextRakutenRequestAt = 0;

export class RakutenBooksMetadataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RakutenBooksMetadataError';
  }
}

export async function scrapeRakutenBooksMetadata(input: {
  currentMetadata: MetadataBookItemRecord['currentMetadata'];
  fallbackTitle: string;
}): Promise<RakutenBooksMatch | null> {
  const config = getRakutenBooksConfig();

  if (!config) {
    throw new RakutenBooksMetadataError('Rakuten Books plugin is not configured.');
  }

  const publicOrigin = process.env.KOYOMI_PUBLIC_ORIGIN?.trim();

  if (!publicOrigin) {
    throw new RakutenBooksMetadataError('KOYOMI_PUBLIC_ORIGIN is required for Rakuten Books requests.');
  }

  const queryTitle = input.currentMetadata.title || input.fallbackTitle;
  const queryAuthor = input.currentMetadata.author;
  const searchUrl = new URL(process.env.RAKUTEN_BOOKS_SEARCH_URL?.trim() || defaultRakutenBooksSearchUrl);
  const startedAt = process.hrtime.bigint();

  searchUrl.searchParams.set('applicationId', config.applicationId);
  searchUrl.searchParams.set('accessKey', config.accessKey);
  searchUrl.searchParams.set('title', queryTitle);
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('formatVersion', '2');
  searchUrl.searchParams.set('hits', '5');

  if (queryAuthor) {
    searchUrl.searchParams.set('author', queryAuthor);
  }

  rakutenBooksLogger.info(
    {
      authorProvided: Boolean(queryAuthor),
      endpointOrigin: searchUrl.origin,
      title: queryTitle,
    },
    'Started Rakuten Books metadata search',
  );

  const requestInit: RequestInit = {
    headers: {
      Origin: publicOrigin,
      Referer: `${publicOrigin.replace(/\/+$/, '')}/`,
      'User-Agent': process.env.RAKUTEN_BOOKS_USER_AGENT?.trim() || defaultUserAgent,
    },
  };
  let response: Response;

  try {
    response = await fetchRakutenBooksWithRetry(searchUrl, requestInit, startedAt);
  } catch (error) {
    rakutenBooksLogger.error(
      {
        durationMs: getDurationMs(startedAt),
        err: error,
      },
      'Rakuten Books metadata request failed',
    );
    throw error;
  }

  if (!response.ok) {
    rakutenBooksLogger.warn(
      {
        durationMs: getDurationMs(startedAt),
        status: response.status,
      },
      'Rakuten Books metadata request rejected',
    );
    throw new RakutenBooksMetadataError(`Rakuten Books request failed with status ${response.status}.`);
  }

  const payload = await response.json() as RakutenBookSearchResponse;
  const items = Array.isArray(payload.Items) ? payload.Items : [];
  const bestItem = selectBestRakutenBookItem(items, {
    author: queryAuthor,
    isbn: input.currentMetadata.isbn,
    title: queryTitle,
  });

  if (!bestItem) {
    rakutenBooksLogger.info(
      {
        durationMs: getDurationMs(startedAt),
        resultCount: items.length,
      },
      'Rakuten Books metadata search returned no candidates',
    );
    return null;
  }

  rakutenBooksLogger.info(
    {
      confidence: bestItem.confidence,
      durationMs: getDurationMs(startedAt),
      externalId: resolveRakutenExternalId(bestItem.item),
      isbn: normalizeText(bestItem.item.isbn),
      resultCount: items.length,
      title: normalizeText(bestItem.item.title),
    },
    'Selected Rakuten Books metadata match',
  );

  return {
    confidence: bestItem.confidence,
    externalId: resolveRakutenExternalId(bestItem.item),
    externalUrl: normalizeText(bestItem.item.itemUrl),
    metadata: {
      author: normalizeText(bestItem.item.author),
      cover: input.currentMetadata.cover,
      coverThumbnail: input.currentMetadata.coverThumbnail,
      description: normalizeText(bestItem.item.itemCaption),
      isbn: normalizeText(bestItem.item.isbn),
      language: input.currentMetadata.language,
      publishedAt: normalizeRakutenSalesDate(bestItem.item.salesDate),
      publisher: normalizeText(bestItem.item.publisherName),
      subjects: input.currentMetadata.subjects,
      title: normalizeText(bestItem.item.title) || input.currentMetadata.title,
    },
  };
}

function getDurationMs(startedAt: bigint) {
  return Number(process.hrtime.bigint() - startedAt) / 1_000_000;
}

async function fetchRakutenBooksWithRetry(url: URL, init: RequestInit, startedAt: bigint) {
  for (let attemptIndex = 0; attemptIndex <= rakutenRetryBackoffMs.length; attemptIndex += 1) {
    const response = await runThrottledRakutenRequest(() => fetch(url, init));

    if (response.status !== 429 || attemptIndex === rakutenRetryBackoffMs.length) {
      return response;
    }

    const retryDelayMs = getRetryDelayMs(response, attemptIndex);

    rakutenBooksLogger.warn(
      {
        attempt: attemptIndex + 1,
        durationMs: getDurationMs(startedAt),
        retryDelayMs,
        status: response.status,
      },
      'Rakuten Books metadata request rate limited; retrying',
    );
    await sleep(retryDelayMs);
  }

  throw new RakutenBooksMetadataError('Rakuten Books request retry loop exited unexpectedly.');
}

async function runThrottledRakutenRequest<T>(request: () => Promise<T>) {
  const queuedRequest = rakutenRequestQueue.then(async () => {
    const now = Date.now();
    const waitMs = Math.max(0, nextRakutenRequestAt - now);

    if (waitMs > 0) {
      await sleep(waitMs);
    }

    nextRakutenRequestAt = Date.now() + rakutenRequestIntervalMs;
    return request();
  });

  rakutenRequestQueue = queuedRequest.then(
    () => undefined,
    () => undefined,
  );

  return queuedRequest;
}

function getRetryDelayMs(response: Response, attemptIndex: number) {
  const retryAfter = response.headers.get('retry-after');
  const retryAfterSeconds = retryAfter ? Number(retryAfter) : Number.NaN;

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.ceil(retryAfterSeconds * 1000);
  }

  return rakutenRetryBackoffMs[attemptIndex] ?? rakutenRetryBackoffMs.at(-1) ?? 3000;
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function getRakutenBooksSourceId() {
  return rakutenBooksPluginId;
}

function selectBestRakutenBookItem(
  items: RakutenBookItem[],
  query: Pick<CatalogBookRecord, 'author' | 'isbn' | 'title'>,
) {
  let bestItem: {confidence: number; item: RakutenBookItem} | null = null;

  for (const item of items) {
    const confidence = scoreRakutenBookItem(item, query);

    if (!bestItem || confidence > bestItem.confidence) {
      bestItem = {confidence, item};
    }
  }

  return bestItem;
}

function scoreRakutenBookItem(item: RakutenBookItem, query: Pick<CatalogBookRecord, 'author' | 'isbn' | 'title'>) {
  const titleScore = getTextSimilarity(query.title, item.title);
  const authorScore = query.author ? getTextSimilarity(query.author, item.author) : 0.5;
  const isbnScore = query.isbn && item.isbn && normalizeComparableText(query.isbn) === normalizeComparableText(item.isbn)
    ? 1
    : 0;

  return Math.round(((titleScore * 0.6) + (authorScore * 0.3) + (isbnScore * 0.1)) * 1000) / 1000;
}

function getTextSimilarity(left: string | undefined, right: string | undefined) {
  const leftText = normalizeComparableText(left);
  const rightText = normalizeComparableText(right);

  if (!leftText || !rightText) {
    return 0;
  }

  if (leftText === rightText) {
    return 1;
  }

  if (leftText.includes(rightText) || rightText.includes(leftText)) {
    return 0.85;
  }

  const leftTokens = new Set(toTokens(leftText));
  const rightTokens = new Set(toTokens(rightText));
  const sharedTokenCount = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  const totalTokenCount = new Set([...leftTokens, ...rightTokens]).size;

  return totalTokenCount > 0 ? sharedTokenCount / totalTokenCount : 0;
}

function toTokens(value: string) {
  return value.split(/[\s/・:：\-_()[\]（）【】]+/).filter(Boolean);
}

function normalizeComparableText(value: string | undefined) {
  return normalizeText(value).toLowerCase().replace(/\s+/g, ' ').trim();
}

function normalizeText(value: string | undefined) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeRakutenSalesDate(value: string | undefined) {
  return normalizeText(value).replace(/頃$/, '').trim();
}

function resolveRakutenExternalId(item: RakutenBookItem) {
  const itemUrl = normalizeText(item.itemUrl);
  const match = itemUrl.match(/\/rb\/([^/]+)\//);

  return match?.[1] ?? normalizeText(item.isbn);
}
