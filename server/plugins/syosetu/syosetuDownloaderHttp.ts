import {fetchTextWithTransientRetry} from '../../http/upstreamRequest.js';

const userAgent = 'koyomi-syosetu/1.0';

export async function fetchSyosetuText(url: string): Promise<string> {
  return await fetchTextWithTransientRetry({
    init: {
      headers: {
        Accept: 'text/html',
        'User-Agent': userAgent,
      },
    },
    requestName: 'Syosetu',
    url,
  });
}
