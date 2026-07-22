import path from 'node:path';

export const immutableClientAssetCacheControl = 'public, max-age=31536000, immutable';
export const revalidatedClientAssetCacheControl = 'no-cache';

const immutableAssetPathPatterns = [
  /(?:^|\/)assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(?:css|js|mjs)$/,
  /(?:^|\/)icons\/[^/]+-v\d+(?:-[^/]+)?\.png$/,
  /(?:^|\/)workbox-[A-Za-z0-9_-]{8,}\.(?:js|mjs)$/,
];

export function getClientAssetCacheControl(filePath: string) {
  const normalizedPath = filePath.split(path.sep).join('/');

  return immutableAssetPathPatterns.some((pattern) => pattern.test(normalizedPath))
    ? immutableClientAssetCacheControl
    : revalidatedClientAssetCacheControl;
}
