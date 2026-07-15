import {fetchTextWithTransientRetry} from '../../http/upstreamRequest.js';
import {parseKakuyomuWorkUrl} from './kakuyomuUrl.js';
import {InvalidSubscriptionTrackingError} from '../pluginContracts.js';

export class KakuyomuTitleFetchError extends InvalidSubscriptionTrackingError {
  constructor(message = 'Failed to load Kakuyomu work title.') {
    super(message);
    this.name = 'KakuyomuTitleFetchError';
  }
}

export async function fetchKakuyomuWorkTitle(url: string) {
  let html: string;

  try {
    html = await fetchTextWithTransientRetry({
      init: {
        headers: {
          Accept: 'text/html',
          'User-Agent': 'Koyomi/1.0',
        },
      },
      requestName: 'Kakuyomu',
      url,
    });
  } catch {
    throw new KakuyomuTitleFetchError();
  }

  const title = normalizeKakuyomuTitle(
    readMetaContent(html, 'og:title') ?? readTitleElement(html) ?? '',
  );

  if (!title) {
    throw new KakuyomuTitleFetchError('Kakuyomu work title was not found.');
  }

  return title;
}

export function resolveKakuyomuSubscriptionSource(input: {title: string; url: string}) {
  const parsedUrl = parseKakuyomuWorkUrl(input.url);

  if (!parsedUrl) {
    return null;
  }

  return {
    externalId: parsedUrl.externalId,
    externalUrl: parsedUrl.externalUrl,
    title: input.title.trim(),
  };
}

function readMetaContent(html: string, property: string) {
  const escapedProperty = escapeRegExp(property);
  const pattern = new RegExp(
    `<meta\\s+[^>]*(?:property|name)=["']${escapedProperty}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    'i',
  );
  const reversePattern = new RegExp(
    `<meta\\s+[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["']${escapedProperty}["'][^>]*>`,
    'i',
  );
  const match = html.match(pattern) ?? html.match(reversePattern);

  return match?.[1] ? decodeHtmlText(match[1]) : null;
}

function readTitleElement(html: string) {
  const match = html.match(/<title(?:\s+[^>]*)?>([^<]+)<\/title>/i);

  return match?.[1] ? decodeHtmlText(match[1]) : null;
}

function normalizeKakuyomuTitle(title: string) {
  return title
    .replace(/\s+-\s+カクヨム\s*$/, '')
    .replace(/\s+カクヨム\s*$/, '')
    .trim();
}

function decodeHtmlText(value: string) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
