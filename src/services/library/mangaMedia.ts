const mangaPagePath = /^\/api\/books\/[^/]+\/manga\/volumes\/[^/]+\/(?:source-pages\/\d+|pages\/\d+\.webp)$/;

export async function fetchMangaPageImage(imageUrl: string, signal?: AbortSignal) {
  const options: RequestInit = {credentials: 'same-origin', signal};
  if (!imageUrl.includes('_sig=') || !/^https?:\/\//.test(imageUrl)) {
    return fetch(imageUrl, options);
  }

  const media = new URL(imageUrl);
  const expires = media.searchParams.get('_exp');
  if (!expires || !media.searchParams.has('_sig') || !mangaPagePath.test(media.pathname)) {
    return fetch(imageUrl, options);
  }

  if (Number(expires) * 1000 > Date.now()) {
    const response = await fetch(imageUrl, options);
    if (response.status !== 401) return response;
  }

  // The authenticated API redirects to a fresh signed URL for the same source and layout.
  media.searchParams.delete('_exp');
  media.searchParams.delete('_sig');
  return fetch(media.pathname + media.search, options);
}
