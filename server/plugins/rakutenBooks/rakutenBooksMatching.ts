import type {CatalogBookRecord, MetadataBookItemRecord} from '../../types.js';
import type {RakutenBookItem, RakutenBooksMatch, RakutenSearchAttempt} from './rakutenBooksTypes.js';

export function buildRakutenSearchAttempts(input: {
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

export function rankRakutenBookItems(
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

export function toRakutenBooksMatch(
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
      serialStartedAt: currentMetadata.serialStartedAt,
      serialUpdatedAt: currentMetadata.serialUpdatedAt,
      serialUrl: currentMetadata.serialUrl,
      title: normalizeText(rankedItem.item.title) || currentMetadata.title,
    },
  };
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
    .replace(/\.(?:epub|txt|azw3|mobi|cbz|zip|cbr|rar|cb7|7z|pdf)$/i, '')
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
