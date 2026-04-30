import {getRakutenBooksConfig, rakutenBooksPluginId} from './pluginConfigRepository.js';
import {createLogger} from './logger.js';
import type {CatalogBookRecord, MetadataBookItemRecord} from './types.js';

export interface RakutenBooksMatch {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: MetadataBookItemRecord['currentMetadata'];
}

export interface RakutenBooksSearchInput {
  author?: string;
  currentMetadata: MetadataBookItemRecord['currentMetadata'];
  fallbackTitle: string;
  isbn?: string;
  title?: string;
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
  const candidates = await searchRakutenBooksCandidates(input);

  return candidates[0] ?? null;
}

export async function searchRakutenBooksCandidates(input: RakutenBooksSearchInput): Promise<RakutenBooksMatch[]> {
  const config = getRakutenBooksConfig();

  if (!config) {
    throw new RakutenBooksMetadataError('Rakuten Books plugin is not configured.');
  }

  const publicOrigin = process.env.KOYOMI_PUBLIC_ORIGIN?.trim();

  if (!publicOrigin) {
    throw new RakutenBooksMetadataError('KOYOMI_PUBLIC_ORIGIN is required for Rakuten Books requests.');
  }

  const searchAttempts = buildRakutenSearchAttempts({
    author: input.author ?? input.currentMetadata.author,
    fallbackTitle: input.fallbackTitle,
    isbn: input.isbn ?? input.currentMetadata.isbn,
    title: input.title ?? input.currentMetadata.title,
  });
  const startedAt = process.hrtime.bigint();

  rakutenBooksLogger.info(
    {
      attemptCount: searchAttempts.length,
      title: searchAttempts[0]?.title || input.currentMetadata.title || input.fallbackTitle,
    },
    'Started Rakuten Books metadata search',
  );

  const candidatesByExternalId = new Map<string, RakutenBooksMatch>();
  let resultCount = 0;
  let lastSearchUrlOrigin = '';

  for (const [attemptIndex, searchAttempt] of searchAttempts.entries()) {
    const searchUrl = buildRakutenSearchUrl(config, searchAttempt);
    const requestInit = buildRakutenRequestInit(publicOrigin);
    let response: Response;

    lastSearchUrlOrigin = searchUrl.origin;
    rakutenBooksLogger.info(
      {
        attempt: attemptIndex + 1,
        authorProvided: Boolean(searchAttempt.author),
        endpointOrigin: searchUrl.origin,
        isbnProvided: Boolean(searchAttempt.isbn),
        title: searchAttempt.title,
      },
      'Started Rakuten Books metadata search attempt',
    );

    try {
      response = await fetchRakutenBooksWithRetry(searchUrl, requestInit, startedAt);
    } catch (error) {
      rakutenBooksLogger.error(
        {
          attempt: attemptIndex + 1,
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
          attempt: attemptIndex + 1,
          durationMs: getDurationMs(startedAt),
          status: response.status,
        },
        'Rakuten Books metadata request rejected',
      );
      throw new RakutenBooksMetadataError(`Rakuten Books request failed with status ${response.status}.`);
    }

    const payload = await response.json() as RakutenBookSearchResponse;
    const items = Array.isArray(payload.Items) ? payload.Items : [];

    resultCount += items.length;

    if (items.length === 0) {
      continue;
    }

    const rankedItems = rankRakutenBookItems(items, {
      author: input.author ?? input.currentMetadata.author,
      isbn: input.isbn ?? input.currentMetadata.isbn,
      title: searchAttempt.title || input.currentMetadata.title || input.fallbackTitle,
    });

    for (const rankedItem of rankedItems) {
      const match = toRakutenBooksMatch(rankedItem, input.currentMetadata);
      const existingMatch = candidatesByExternalId.get(match.externalId);

      if (!existingMatch || match.confidence > existingMatch.confidence) {
        candidatesByExternalId.set(match.externalId, match);
      }
    }

    break;
  }

  const candidates = [...candidatesByExternalId.values()]
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, 20);

  if (candidates.length === 0) {
    rakutenBooksLogger.info(
      {
        durationMs: getDurationMs(startedAt),
        endpointOrigin: lastSearchUrlOrigin,
        resultCount,
      },
      'Rakuten Books metadata search returned no candidates',
    );
    return [];
  }

  const bestItem = candidates[0];

  rakutenBooksLogger.info(
    {
      confidence: bestItem?.confidence,
      candidateCount: candidates.length,
      durationMs: getDurationMs(startedAt),
      externalId: bestItem?.externalId,
      isbn: bestItem?.metadata.isbn,
      resultCount,
      title: bestItem?.metadata.title,
    },
    'Found Rakuten Books metadata candidates',
  );

  return candidates;
}

function toRakutenBooksMatch(
  rankedItem: {confidence: number; item: RakutenBookItem},
  currentMetadata: MetadataBookItemRecord['currentMetadata'],
): RakutenBooksMatch {
  return {
    confidence: rankedItem.confidence,
    externalId: resolveRakutenExternalId(rankedItem.item),
    externalUrl: normalizeText(rankedItem.item.itemUrl),
    metadata: {
      author: normalizeText(rankedItem.item.author),
      cover: currentMetadata.cover,
      coverThumbnail: currentMetadata.coverThumbnail,
      description: normalizeText(rankedItem.item.itemCaption),
      isbn: normalizeText(rankedItem.item.isbn),
      language: currentMetadata.language,
      publishedAt: normalizeRakutenSalesDate(rankedItem.item.salesDate),
      publisher: normalizeText(rankedItem.item.publisherName),
      subjects: currentMetadata.subjects,
      title: normalizeText(rankedItem.item.title) || currentMetadata.title,
    },
  };
}

function buildRakutenSearchUrl(
  config: {accessKey: string; applicationId: string},
  searchAttempt: RakutenSearchAttempt,
) {
  const searchUrl = new URL(process.env.RAKUTEN_BOOKS_SEARCH_URL?.trim() || defaultRakutenBooksSearchUrl);

  searchUrl.searchParams.set('applicationId', config.applicationId);
  searchUrl.searchParams.set('accessKey', config.accessKey);
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('formatVersion', '2');
  searchUrl.searchParams.set('hits', '20');

  if (searchAttempt.isbn) {
    searchUrl.searchParams.set('isbn', searchAttempt.isbn);
  } else {
    searchUrl.searchParams.set('title', searchAttempt.title);
  }

  if (searchAttempt.author) {
    searchUrl.searchParams.set('author', searchAttempt.author);
  }

  return searchUrl;
}

function buildRakutenRequestInit(publicOrigin: string): RequestInit {
  return {
    headers: {
      Origin: publicOrigin,
      Referer: `${publicOrigin.replace(/\/+$/, '')}/`,
      'User-Agent': process.env.RAKUTEN_BOOKS_USER_AGENT?.trim() || defaultUserAgent,
    },
  };
}

interface RakutenSearchAttempt {
  author: string;
  isbn: string;
  title: string;
}

function buildRakutenSearchAttempts(input: {
  author: string;
  fallbackTitle: string;
  isbn: string;
  title: string;
}): RakutenSearchAttempt[] {
  const attempts: RakutenSearchAttempt[] = [];
  const author = normalizeRakutenAuthor(input.author);
  const isbn = normalizeRakutenIsbn(input.isbn);
  const rawTitleCandidates = shouldPreferFallbackTitle(input.title)
    ? [input.fallbackTitle, input.title]
    : [input.title, input.fallbackTitle];
  const titleCandidates = normalizeUniqueValues(rawTitleCandidates.map(cleanRakutenQueryTitle));

  if (isbn) {
    attempts.push({author: '', isbn, title: ''});
  }

  for (const title of titleCandidates) {
    attempts.push({author, isbn: '', title});
  }

  for (const title of titleCandidates) {
    attempts.push({author: '', isbn: '', title});
  }

  return attempts;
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

function rankRakutenBookItems(
  items: RakutenBookItem[],
  query: Pick<CatalogBookRecord, 'author' | 'isbn' | 'title'>,
) {
  return items
    .map((item) => ({
      confidence: scoreRakutenBookItem(item, query),
      item,
    }))
    .sort((left, right) => right.confidence - left.confidence);
}

function scoreRakutenBookItem(item: RakutenBookItem, query: Pick<CatalogBookRecord, 'author' | 'isbn' | 'title'>) {
  const titleScore = getTextSimilarity(query.title, item.title);
  const authorScore = query.author ? getTextSimilarity(query.author, item.author) : 0.5;
  const isbnScore = query.isbn && item.isbn && normalizeComparableText(query.isbn) === normalizeComparableText(item.isbn)
    ? 1
    : 0;

  return Math.round(((titleScore * 0.6) + (authorScore * 0.3) + (isbnScore * 0.1)) * 1000) / 1000;
}

function shouldPreferFallbackTitle(title: string) {
  const normalizedTitle = normalizeText(title);

  return /^\[[^\]]+\]/.test(normalizedTitle) || /シリーズ\s*[0-9０-９]+$/u.test(normalizedTitle);
}

function cleanRakutenQueryTitle(value: string) {
  return normalizeText(value)
    .replace(/\.epub$/i, '')
    .replace(/^\[[^\]]+\]\s*/u, '')
    .replace(/\s*\([^)]*(?:文庫|BOOKS|コミック|ノベル|Z-Library)[^)]*\)\s*$/iu, '')
    .replace(/\s*（[^）]*(?:文庫|BOOKS|コミック|ノベル|Z-Library)[^）]*）\s*$/iu, '')
    .replace(/\s*[（(][0-9０-９]+[）)]\s*$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRakutenAuthor(value: string) {
  return normalizeText(value)
    .split(/[,/／、]/u)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRakutenIsbn(value: string) {
  const isbn = normalizeText(value).replace(/[^0-9Xx]/g, '').toUpperCase();

  return isbn.length === 10 || isbn.length === 13 ? isbn : '';
}

function normalizeUniqueValues(values: string[]) {
  const normalizedValues: string[] = [];
  const seenValues = new Set<string>();

  for (const value of values) {
    const normalizedValue = normalizeText(value);
    const key = normalizeComparableText(normalizedValue);

    if (!normalizedValue || seenValues.has(key)) {
      continue;
    }

    seenValues.add(key);
    normalizedValues.push(normalizedValue);
  }

  return normalizedValues;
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
  return normalizeText(value)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/([#＃])0+([0-9]+)/g, '$1$2')
    .replace(/[（(][0-9]+[）)]$/g, '')
    .trim();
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
