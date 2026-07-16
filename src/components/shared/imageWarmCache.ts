import {
  createImageWarmScheduler,
  type ImageWarmPriority,
} from './imageWarmScheduler';

const warmedImageLimit = 160;
const warmedImages: Array<{image: HTMLImageElement; url: string}> = [];
const warmedImageUrlSet = new Set<string>();
const warmingImageUrlSet = new Set<string>();
const imageWarmScheduler = createImageWarmScheduler(loadAndDecodeImage);

export function warmImageUrls(
  urls: string[],
  priority: ImageWarmPriority = 'background',
) {
  for (const url of urls) {
    warmImageUrl(url, priority);
  }
}

export function warmImageUrl(
  url: string,
  priority: ImageWarmPriority = 'background',
) {
  const normalizedUrl = url.trim();

  if (!normalizedUrl || warmedImageUrlSet.has(normalizedUrl)) {
    return;
  }

  if (!warmingImageUrlSet.has(normalizedUrl)) {
    warmingImageUrlSet.add(normalizedUrl);
  }

  imageWarmScheduler.schedule(normalizedUrl, priority);
}

function loadAndDecodeImage(url: string) {
  return new Promise<void>((resolve) => {
    const image = new Image();

    image.decoding = 'async';
    image.onload = () => {
      void image.decode()
        .then(() => rememberWarmedImage(url, image))
        .catch(() => releaseImage(image))
        .finally(() => {
          warmingImageUrlSet.delete(url);
          resolve();
        });
    };
    image.onerror = () => {
      warmingImageUrlSet.delete(url);
      releaseImage(image);
      resolve();
    };
    image.src = url;
  });
}

function rememberWarmedImage(url: string, image: HTMLImageElement) {
  warmedImageUrlSet.add(url);
  warmedImages.push({image, url});

  while (warmedImages.length > warmedImageLimit) {
    const expiredImage = warmedImages.shift();

    if (expiredImage) {
      warmedImageUrlSet.delete(expiredImage.url);
      releaseImage(expiredImage.image);
    }
  }
}

function releaseImage(image: HTMLImageElement) {
  image.onload = null;
  image.onerror = null;
  image.src = '';
}
