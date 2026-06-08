import {load} from 'cheerio';

import {InvalidSubscriptionTrackingError} from '../pluginContracts.js';
import {fetchSyosetuText} from './syosetuDownloaderHttp.js';
import {normalizeWhitespace} from './syosetuDownloaderXml.js';
import {parseSyosetuWorkUrl} from './syosetuUrl.js';

export class SyosetuTitleFetchError extends InvalidSubscriptionTrackingError {
  constructor(message = 'Failed to load Syosetu work title.') {
    super(message);
    this.name = 'SyosetuTitleFetchError';
  }
}

export async function fetchSyosetuWorkTitle(url: string) {
  const html = await fetchSyosetuText(url);
  const $ = load(html);
  const title = normalizeWhitespace($('.p-novel__title').first().text() || $('meta[property="og:title"]').attr('content') || '');

  if (!title) {
    throw new SyosetuTitleFetchError('Syosetu work title was not found.');
  }

  return title;
}

export function resolveSyosetuSubscriptionSource(input: {title: string; url: string}) {
  const parsedUrl = parseSyosetuWorkUrl(input.url);

  if (!parsedUrl) {
    return null;
  }

  return {
    externalId: parsedUrl.externalId,
    externalUrl: parsedUrl.externalUrl,
    title: input.title.trim(),
  };
}
