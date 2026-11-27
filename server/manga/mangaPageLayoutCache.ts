import fs from 'node:fs';
import path from 'node:path';

import {mangaPageAssetsDirectoryPath} from '../dataPaths.js';
import type {
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
} from '../types.js';
import type {MangaPageEntry} from './mangaSourceTypes.js';
import {
  mangaDoublePageCoverCacheSegment,
  mangaPageLayoutVersion,
  shouldUseDoublePageCoverCacheSegment,
} from './mangaPageLayoutCacheKeys.js';
import {
  buildMangaReaderDisplayPages,
  type MangaReaderDisplayPage,
} from './mangaPageLayout.js';

const pendingDisplayPageBuilds = new Map<string, Promise<MangaReaderDisplayPage[]>>();

interface MangaPageLayoutManifest {
  pages: MangaReaderDisplayPage[];
  sourcePageCount: number;
  version: number;
}

export async function getMangaReaderDisplayPages(
  contentFingerprint: string,
  imageEntries: MangaPageEntry[],
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover = false,
) {
  if (pageLayout === 'original') {
    return buildMangaReaderDisplayPages(imageEntries, pageLayout, pageTurnDirection, doublePageIncludesCover);
  }

  const manifestPath = getMangaPageLayoutManifestPath(
    contentFingerprint,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );
  const cachedDisplayPages = await readMangaPageLayoutManifest(manifestPath, imageEntries.length);

  if (cachedDisplayPages) {
    return cachedDisplayPages;
  }

  const pendingBuild = pendingDisplayPageBuilds.get(manifestPath);

  if (pendingBuild !== undefined) {
    return pendingBuild;
  }

  const displayPageBuild = buildAndWriteMangaPageLayoutManifest(
    manifestPath,
    imageEntries,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );

  pendingDisplayPageBuilds.set(manifestPath, displayPageBuild);

  try {
    return await displayPageBuild;
  } finally {
    pendingDisplayPageBuilds.delete(manifestPath);
  }
}

export async function getCachedMangaReaderDisplayPageCount(
  contentFingerprint: string,
  sourcePageCount: number,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover = false,
) {
  if (sourcePageCount <= 0) {
    return null;
  }

  if (pageLayout === 'original') {
    return sourcePageCount;
  }

  const manifestPath = getMangaPageLayoutManifestPath(
    contentFingerprint,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );
  const cachedDisplayPages = await readMangaPageLayoutManifest(manifestPath, sourcePageCount);

  return cachedDisplayPages?.length ?? null;
}

function getMangaPageLayoutManifestPath(
  contentFingerprint: string,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
) {
  const pathSegments = [
    mangaPageAssetsDirectoryPath,
    contentFingerprint,
    pageLayout,
    pageTurnDirection,
  ];

  if (shouldUseDoublePageCoverCacheSegment(pageLayout, doublePageIncludesCover)) {
    pathSegments.push(mangaDoublePageCoverCacheSegment);
  }

  return path.join(
    ...pathSegments,
    'manifest.json',
  );
}

async function readMangaPageLayoutManifest(manifestPath: string, sourcePageCount: number) {
  if (!fs.existsSync(manifestPath)) {
    return null;
  }

  const manifest = JSON.parse(
    await fs.promises.readFile(manifestPath, 'utf8'),
  ) as MangaPageLayoutManifest;

  return manifest.version === mangaPageLayoutVersion && manifest.sourcePageCount === sourcePageCount
    ? manifest.pages
    : null;
}

async function buildAndWriteMangaPageLayoutManifest(
  manifestPath: string,
  imageEntries: MangaPageEntry[],
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
) {
  const displayPages = await buildMangaReaderDisplayPages(
    imageEntries,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );
  const manifest: MangaPageLayoutManifest = {
    pages: displayPages,
    sourcePageCount: imageEntries.length,
    version: mangaPageLayoutVersion,
  };

  await fs.promises.mkdir(path.dirname(manifestPath), {recursive: true});
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest));

  return displayPages;
}
