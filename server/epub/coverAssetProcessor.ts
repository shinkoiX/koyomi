import fs from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import {coverAssetsDirectoryPath, coverAssetsPublicPath} from '../dataPaths.js';

export interface CoverAssetPaths {
  cover: string;
  coverThumbnail: string;
}

export async function writeCoverAssets(input: {
  buffer: Buffer;
  contentFingerprint: string;
  extension: string;
  coverDirectoryPath?: string;
  coverPublicBasePath?: string;
}): Promise<CoverAssetPaths> {
  const extension = normalizeExtension(input.extension);
  const coverDirectoryPath = input.coverDirectoryPath ?? coverAssetsDirectoryPath;
  const coverPublicBasePath = input.coverPublicBasePath ?? coverAssetsPublicPath;
  const originalFileName = `${input.contentFingerprint}.${extension}`;
  const thumbnailFileName = getCoverThumbnailFileName(input.contentFingerprint);
  const originalPath = path.join(coverDirectoryPath, originalFileName);
  const thumbnailPath = path.join(coverDirectoryPath, thumbnailFileName);

  await fs.promises.mkdir(coverDirectoryPath, {recursive: true});

  if (!fs.existsSync(originalPath)) {
    await fs.promises.writeFile(originalPath, input.buffer);
  }

  if (!fs.existsSync(thumbnailPath)) {
    await sharp(input.buffer)
      .rotate()
      .resize({
        fit: 'inside',
        height: 720,
        width: 480,
        withoutEnlargement: true,
      })
      .webp({quality: 80})
      .toFile(thumbnailPath);
  }

  return {
    cover: toPublicAssetPath(coverPublicBasePath, originalFileName),
    coverThumbnail: toPublicAssetPath(coverPublicBasePath, thumbnailFileName),
  };
}

export function getCoverThumbnailAssetPaths(input: {
  contentFingerprint: string;
  coverDirectoryPath?: string;
  coverPublicBasePath?: string;
}) {
  const fileName = getCoverThumbnailFileName(input.contentFingerprint);
  const coverDirectoryPath = input.coverDirectoryPath ?? coverAssetsDirectoryPath;
  const coverPublicBasePath = input.coverPublicBasePath ?? coverAssetsPublicPath;

  return {
    filePath: path.join(coverDirectoryPath, fileName),
    publicPath: toPublicAssetPath(coverPublicBasePath, fileName),
  };
}

function normalizeExtension(extension: string) {
  const normalized = extension.replace(/^\./, '').toLowerCase();

  if (normalized === 'jpeg') {
    return 'jpg';
  }

  return normalized || 'jpg';
}

function getCoverThumbnailFileName(contentFingerprint: string) {
  return `${contentFingerprint}.thumb.webp`;
}

function toPublicAssetPath(basePath: string, fileName: string) {
  return `${basePath}/${encodeURIComponent(fileName)}`;
}
