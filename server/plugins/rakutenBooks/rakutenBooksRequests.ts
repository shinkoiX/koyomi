import {createLogger} from '../../logger.js';
import {getDurationMs} from '../../metadata/metadataScrapeResults.js';
import {RakutenBooksMetadataError} from './rakutenBooksTypes.js';
import type {RakutenBooksConfig, RakutenSearchAttempt} from './rakutenBooksTypes.js';

const defaultRakutenBooksSearchUrl = 'https://openapi.rakuten.co.jp/services/api/BooksBook/Search/20170404';
const defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const rakutenRequestIntervalMs = 500;
const rakutenRetryBackoffMs = [750, 1500, 3000] as const;
const rakutenBooksLogger = createLogger({component: 'rakutenBooksMetadataSource'});

let rakutenRequestQueue = Promise.resolve();
let nextRakutenRequestAt = 0;

export function buildRakutenSearchUrl(
  config: RakutenBooksConfig,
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

export function buildRakutenRequestInit(publicOrigin: string): RequestInit {
  return {
    headers: {
      Origin: publicOrigin,
      Referer: `${publicOrigin.replace(/\/+$/, '')}/`,
      'User-Agent': process.env.RAKUTEN_BOOKS_USER_AGENT?.trim() || defaultUserAgent,
    },
  };
}

export async function fetchRakutenBooksWithRetry(url: URL, init: RequestInit, startedAt: bigint) {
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
