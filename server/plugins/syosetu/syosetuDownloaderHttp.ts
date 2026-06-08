const userAgent = 'koyomi-syosetu/1.0';

export async function fetchSyosetuText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      Accept: 'text/html',
      'User-Agent': userAgent,
    },
  });

  if (!response.ok) {
    throw new Error(`Syosetu request failed with HTTP ${response.status}: ${url}`);
  }

  return response.text();
}
