import {createHash} from 'node:crypto';
import path from 'node:path';

import {
  coverAssetsDirectoryPath,
  coverAssetsPublicPath,
  shelfCoverCollageAssetsPublicPath,
} from '../dataPaths.js';

export const shelfCoverCollageSourceCount = 4;
export const shelfCoverCollageVariants = ['portrait', 'landscape'] as const;

export type ShelfCoverCollageVariant = (typeof shelfCoverCollageVariants)[number];

export interface ShelfCoverCollageAsset {
  cover: string;
  covers: string[];
}

export function createShelfCoverCollageAsset(
  covers: string[],
  variant: ShelfCoverCollageVariant,
): ShelfCoverCollageAsset {
  const normalizedCovers = normalizeShelfCoverCollageSources(covers);

  if (normalizedCovers.length < 2) {
    return {
      cover: normalizedCovers[0] ?? '',
      covers: normalizedCovers,
    };
  }

  const collageSources = Array.from(
    {length: shelfCoverCollageSourceCount},
    (_, index) => normalizedCovers[index % normalizedCovers.length],
  );
  const fileName = getShelfCoverCollageFileName(collageSources, variant);
  const searchParams = new URLSearchParams({variant});

  for (const source of collageSources) {
    searchParams.append('source', source);
  }

  return {
    cover: `${shelfCoverCollageAssetsPublicPath}/${fileName}?${searchParams.toString()}`,
    covers: normalizedCovers,
  };
}

export function getShelfCoverCollageFileName(
  sources: string[],
  variant: ShelfCoverCollageVariant,
) {
  const digest = createHash('sha256')
    .update(['v1', variant, ...sources].join('\0'))
    .digest('hex');

  return `${digest}.webp`;
}

export function isShelfCoverCollageVariant(value: string): value is ShelfCoverCollageVariant {
  return shelfCoverCollageVariants.includes(value as ShelfCoverCollageVariant);
}

export function resolveShelfCoverCollageSourcePath(source: string) {
  const prefix = `${coverAssetsPublicPath}/`;

  if (!source.startsWith(prefix)) {
    return null;
  }

  const encodedFileName = source.slice(prefix.length);

  if (!encodedFileName || encodedFileName.includes('/')) {
    return null;
  }

  let fileName: string;

  try {
    fileName = decodeURIComponent(encodedFileName);
  } catch {
    return null;
  }

  if (path.basename(fileName) !== fileName) {
    return null;
  }

  return path.join(coverAssetsDirectoryPath, fileName);
}

function normalizeShelfCoverCollageSources(covers: string[]) {
  const normalizedCovers: string[] = [];

  for (const cover of covers) {
    const normalizedCover = cover.trim();

    if (
      normalizedCover
      && !normalizedCovers.includes(normalizedCover)
      && resolveShelfCoverCollageSourcePath(normalizedCover)
    ) {
      normalizedCovers.push(normalizedCover);
    }

    if (normalizedCovers.length === shelfCoverCollageSourceCount) {
      break;
    }
  }

  return normalizedCovers;
}
