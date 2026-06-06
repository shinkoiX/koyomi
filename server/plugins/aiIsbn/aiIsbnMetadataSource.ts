import {getAiIsbnConfig} from './aiIsbnConfigRepository.js';
import {isValidAiIsbn, normalizeAiIsbnResult} from './aiIsbnMatching.js';
import {buildAiMetadataPrompt} from './aiIsbnPrompt.js';
import {requestAiMetadata} from './aiIsbnRequests.js';
import type {AiIsbnMatch} from './aiIsbnTypes.js';
import type {
  MetadataSourceCandidateSearchInput,
  MetadataSourceScrapeInput,
} from '../pluginContracts.js';

export async function scrapeAiIsbnMetadata(input: MetadataSourceScrapeInput): Promise<AiIsbnMatch | null> {
  if (input.shelf.bookType !== 'NovelPublished') {
    return null;
  }

  return findAiIsbnMatch({
    author: input.previousMetadata.author,
    fallbackTitle: input.fallbackTitle,
    isbn: input.previousMetadata.isbn,
    previousMetadata: input.previousMetadata,
    shelfType: input.shelf.bookType,
    title: input.previousMetadata.title,
  });
}

export async function searchAiIsbnCandidates(input: MetadataSourceCandidateSearchInput): Promise<AiIsbnMatch[]> {
  if (input.shelf.bookType !== 'NovelPublished') {
    return [];
  }

  const match = await findAiIsbnMatch({
    author: input.author,
    fallbackTitle: input.fallbackTitle,
    isbn: input.isbn,
    previousMetadata: input.previousMetadata,
    shelfType: input.shelf.bookType,
    title: input.title,
  });

  return match ? [match] : [];
}

async function findAiIsbnMatch(input: {
  author: string;
  fallbackTitle: string;
  isbn: string;
  previousMetadata: MetadataSourceScrapeInput['previousMetadata'];
  shelfType: MetadataSourceScrapeInput['shelf']['bookType'];
  title: string;
}) {
  if (isValidAiIsbn(input.isbn)) {
    return null;
  }

  const config = getAiIsbnConfig();

  if (!config) {
    return null;
  }

  const aiMetadata = await requestAiMetadata(config, buildAiMetadataPrompt(input));
  const result = normalizeAiIsbnResult(aiMetadata);

  if (!result || !aiMetadata) {
    return null;
  }

  return {
    confidence: result.confidence,
    externalId: result.isbn,
    externalUrl: '',
    metadata: {
      ...input.previousMetadata,
      author: aiMetadata.author || input.previousMetadata.author,
      description: aiMetadata.description || input.previousMetadata.description,
      isbn: result.isbn,
      language: aiMetadata.language || input.previousMetadata.language,
      publishedAt: aiMetadata.publishedAt || input.previousMetadata.publishedAt,
      publisher: aiMetadata.publisher || input.previousMetadata.publisher,
      title: aiMetadata.title || input.previousMetadata.title,
    },
  };
}
