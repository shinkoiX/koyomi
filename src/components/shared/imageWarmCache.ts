const warmedImageLimit = 160;
const warmedImageUrls: string[] = [];
const warmedImageUrlSet = new Set<string>();
const warmingImageUrlSet = new Set<string>();

export function warmImageUrls(urls: string[]) {
  for (const url of urls) {
    warmImageUrl(url);
  }
}

export function warmImageUrl(url: string) {
  const normalizedUrl = url.trim();

  if (!normalizedUrl || warmedImageUrlSet.has(normalizedUrl) || warmingImageUrlSet.has(normalizedUrl)) {
    return;
  }

  warmingImageUrlSet.add(normalizedUrl);
  const image = new Image();

  image.decoding = 'async';
  image.onload = () => {
    warmingImageUrlSet.delete(normalizedUrl);
    rememberWarmedImageUrl(normalizedUrl);
  };
  image.onerror = () => {
    warmingImageUrlSet.delete(normalizedUrl);
  };
  image.src = normalizedUrl;
}

function rememberWarmedImageUrl(url: string) {
  warmedImageUrlSet.add(url);
  warmedImageUrls.push(url);

  while (warmedImageUrls.length > warmedImageLimit) {
    const expiredUrl = warmedImageUrls.shift();

    if (expiredUrl) {
      warmedImageUrlSet.delete(expiredUrl);
    }
  }
}
