import {createLogger} from '../logger.js';
import {getRakutenBooksConfig, rakutenBooksPluginId} from '../settings/pluginConfigRepository.js';
import {getDurationMs} from './metadataScrapeResults.js';
import {
  buildRakutenSearchAttempts,
  rankRakutenBookItems,
  toRakutenBooksMatch,
} from './rakutenBooksMatching.js';
import {
  buildRakutenRequestInit,
  buildRakutenSearchUrl,
  fetchRakutenBooksWithRetry,
} from './rakutenBooksRequests.js';
import {RakutenBooksMetadataError} from './rakutenBooksTypes.js';
import type {
  RakutenBookSearchResponse,
  RakutenBooksMatch,
  RakutenBooksSearchInput,
} from './rakutenBooksTypes.js';

export type {RakutenBooksMatch, RakutenBooksSearchInput} from './rakutenBooksTypes.js';
export {RakutenBooksMetadataError} from './rakutenBooksTypes.js';

const rakutenBooksLogger = createLogger({component: 'rakutenBooksMetadataSource'});

export async function scrapeRakutenBooksMetadata(input: {
  currentMetadata: RakutenBooksSearchInput['currentMetadata'];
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

export function getRakutenBooksSourceId() {
  return rakutenBooksPluginId;
}
