import {fetchTextWithTransientRetry} from '../../http/upstreamRequest.js';

const userAgent = 'koyomi-kakuyomu/1.0';

export async function fetchKakuyomuText(url: string): Promise<string> {
  return await fetchTextWithTransientRetry({
    init: {
      headers: {
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'ja,en;q=0.9',
        'user-agent': userAgent,
      },
    },
    requestName: 'Kakuyomu',
    url,
  });
}
