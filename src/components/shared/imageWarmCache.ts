const maxConcurrentWarmImages = 3;
const queuedImageLimit = 48;
const warmedImageLimit = 160;
const warmedImageUrls: string[] = [];
const warmedImageUrlSet = new Set<string>();
const warmingImageUrlSet = new Set<string>();
const queuedImageUrls: string[] = [];
const queuedImageUrlSet = new Set<string>();

export function warmImageUrls(urls: string[]) {
  for (const url of urls) {
    warmImageUrl(url);
  }
}

export function warmImageUrl(url: string) {
  const normalizedUrl = url.trim();

  if (
    !normalizedUrl
    || warmedImageUrlSet.has(normalizedUrl)
    || warmingImageUrlSet.has(normalizedUrl)
    || queuedImageUrlSet.has(normalizedUrl)
    || queuedImageUrls.length >= queuedImageLimit
  ) {
    return;
  }

  queuedImageUrls.push(normalizedUrl);
  queuedImageUrlSet.add(normalizedUrl);
  startQueuedImageWarmups();
}

function startQueuedImageWarmups() {
  while (
    warmingImageUrlSet.size < maxConcurrentWarmImages
    && queuedImageUrls.length > 0
  ) {
    const url = queuedImageUrls.shift();

    if (!url) {
      return;
    }

    queuedImageUrlSet.delete(url);
    startImageWarmup(url);
  }
}

function startImageWarmup(normalizedUrl: string) {
  warmingImageUrlSet.add(normalizedUrl);
  const image = new Image();

  image.decoding = 'async';
  image.onload = () => {
    warmingImageUrlSet.delete(normalizedUrl);
    rememberWarmedImageUrl(normalizedUrl);
    startQueuedImageWarmups();
  };
  image.onerror = () => {
    warmingImageUrlSet.delete(normalizedUrl);
    startQueuedImageWarmups();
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
