import type {MetadataSourceScrapeInput} from '../pluginContracts.js';

export function buildAiMetadataPrompt(input: {
  author: string;
  fallbackTitle: string;
  isbn: string;
  shelfType: MetadataSourceScrapeInput['shelf']['bookType'];
  title: string;
}) {
  return [
    'Find metadata for this book.',
    'Use web search to verify the exact book before returning it.',
    'Return only compact JSON. Do not wrap it in markdown and do not include prose.',
    'Use empty strings and confidence 0 when the exact book is uncertain.',
    '',
    'Required JSON shape:',
    '{"title":"","author":"","publisher":"","publishedAt":"","isbn":"9780000000000","language":"","description":"","confidence":0.0}',
    '',
    'Field rules:',
    '- title: the official full title exactly as the publisher/bookstore lists it. Include the official volume number and subtitle when they are part of the listed title. Do not split title into separate volume or subtitle fields.',
    '- author: contributors separated by " / ". Put primary author first, illustrator second, translator third. Add role in parentheses for non-primary roles, such as "川原礫 / abec (illust)".',
    '- publishedAt: Gregorian date in ISO format. Use YYYY-MM-DD when day is known, YYYY-MM when only month is known, YYYY when only year is known. Zero-pad month and day.',
    '- isbn: ISBN-13 or ISBN-10 only, without hyphens or spaces.',
    '- language: ISO 639-1 code such as "ja" or "en".',
    '- description: official publisher/bookstore synopsis when available. Preserve the original language. Do not invent a summary. Use "" when no official synopsis is found.',
    '- confidence: number from 0 to 1.',
    '',
    'Matching rules:',
    '- The metadata must match the exact same volume number as the title or file title.',
    '- If the title says volume 7, do not return volume 8 or any nearby volume.',
    '- If the title has a subtitle, verify that subtitle against the exact publication and include it in title exactly as officially listed.',
    '- Prefer the printed/published book ISBN. Do not return a web serialization page or ebook-only identifier.',
    '',
    `Title: ${input.title}`,
    `Author: ${input.author}`,
    `File title: ${input.fallbackTitle}`,
    `Current ISBN: ${input.isbn}`,
    `Shelf type: ${formatShelfType(input.shelfType)}`,
  ].join('\n');
}

function formatShelfType(shelfType: MetadataSourceScrapeInput['shelf']['bookType']) {
  if (shelfType === 'NovelPublished') {
    return 'Novel (Published)';
  }

  if (shelfType === 'NovelWeb') {
    return 'Novel (Web)';
  }

  return shelfType;
}
