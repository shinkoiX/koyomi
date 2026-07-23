import sharp from 'sharp';

import {
  getShelfCoverCollageFileName,
  resolveShelfCoverCollageSourcePath,
  shelfCoverCollageSourceCount,
  type ShelfCoverCollageVariant,
} from './shelfCoverCollageAssets.js';

const collageTrackSize = 4;
const collageTileRadius = 7;
const collageAssetCacheEntryLimit = 128;
const collageAssetCache = new Map<string, Buffer>();
const pendingAssets = new Map<string, Promise<Buffer>>();

const collageLayouts: Record<ShelfCoverCollageVariant, {height: number; width: number}> = {
  landscape: {height: 480, width: 720},
  portrait: {height: 720, width: 480},
};

export function loadShelfCoverCollageAsset(input: {
  fileName: string;
  sources: string[];
  variant: ShelfCoverCollageVariant;
}) {
  const expectedFileName = getShelfCoverCollageFileName(input.sources, input.variant);

  if (
    input.fileName !== expectedFileName
    || input.sources.length !== shelfCoverCollageSourceCount
  ) {
    throw new InvalidShelfCoverCollageAssetError();
  }

  const sourcePaths = input.sources.map(resolveShelfCoverCollageSourcePath);

  if (sourcePaths.some((sourcePath) => sourcePath === null)) {
    throw new InvalidShelfCoverCollageAssetError();
  }

  const cachedAsset = collageAssetCache.get(input.fileName);

  if (cachedAsset !== undefined) {
    collageAssetCache.delete(input.fileName);
    collageAssetCache.set(input.fileName, cachedAsset);
    return Promise.resolve(cachedAsset);
  }

  const pendingAsset = pendingAssets.get(input.fileName);

  if (pendingAsset !== undefined) {
    return pendingAsset;
  }

  const assetPromise = renderShelfCoverCollage({
    sourcePaths: sourcePaths as string[],
    variant: input.variant,
  }).then((asset) => {
    collageAssetCache.set(input.fileName, asset);
    trimCollageAssetCache();
    return asset;
  }).finally(() => {
    pendingAssets.delete(input.fileName);
  });
  pendingAssets.set(input.fileName, assetPromise);
  return assetPromise;
}

export class InvalidShelfCoverCollageAssetError extends Error {
  constructor() {
    super('Invalid shelf cover collage asset.');
    this.name = 'InvalidShelfCoverCollageAssetError';
  }
}

export async function renderShelfCoverCollage(input: {
  sourcePaths: string[];
  variant: ShelfCoverCollageVariant;
}) {
  const layout = collageLayouts[input.variant];
  const tileWidth = (layout.width - collageTrackSize * 3) / 2;
  const tileHeight = (layout.height - collageTrackSize * 3) / 2;
  const positions = [
    {left: collageTrackSize, top: collageTrackSize},
    {left: tileWidth + collageTrackSize * 2, top: collageTrackSize},
    {left: collageTrackSize, top: tileHeight + collageTrackSize * 2},
    {left: tileWidth + collageTrackSize * 2, top: tileHeight + collageTrackSize * 2},
  ];
  const tiles = await Promise.all(input.sourcePaths.map((sourcePath) =>
    renderCoverTile(sourcePath, tileWidth, tileHeight),
  ));
  return sharp({
    create: {
      background: {alpha: 0, b: 0, g: 0, r: 0},
      channels: 4,
      height: layout.height,
      width: layout.width,
    },
  })
    .composite(tiles.map((tile, index) => ({
      input: tile,
      ...positions[index],
    })))
    .webp({alphaQuality: 100, effort: 4, quality: 80})
    .toBuffer();
}

function trimCollageAssetCache() {
  while (collageAssetCache.size > collageAssetCacheEntryLimit) {
    const oldestFileName = collageAssetCache.keys().next().value;

    if (oldestFileName === undefined) {
      return;
    }

    collageAssetCache.delete(oldestFileName);
  }
}

async function renderCoverTile(
  sourcePath: string,
  width: number,
  height: number,
) {
  const roundedMask = Buffer.from(
    `<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${collageTileRadius}" fill="white"/></svg>`,
  );

  return sharp(sourcePath)
    .rotate()
    .resize({fit: 'cover', height, position: 'centre', width})
    .modulate({brightness: 1.1})
    .ensureAlpha()
    .composite([{blend: 'dest-in', input: roundedMask}])
    .png()
    .toBuffer();
}
