import fs from 'node:fs';
import path from 'node:path';

import type JSZip from 'jszip';

import {mangaPageAssetsDirectoryPath} from '../dataPaths.js';
import type {
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
} from '../types.js';
import {
  buildMangaReaderDisplayPages,
  type MangaReaderDisplayPage,
} from './mangaPageLayout.js';

const mangaPageLayoutManifestVersion = 1;
const pendingDisplayPageBuilds = new Map<string, Promise<MangaReaderDisplayPage[]>>();

interface MangaPageLayoutManifest {
  pages: MangaReaderDisplayPage[];
  sourcePageCount: number;
  version: number;
}

export async function getMangaReaderDisplayPages(
  contentFingerprint: string,
  imageEntries: JSZip.JSZipObject[],
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  if (pageLayout === 'original') {
    return buildMangaReaderDisplayPages(imageEntries, pageLayout, pageTurnDirection);
  }

  const manifestPath = getMangaPageLayoutManifestPath(contentFingerprint, pageLayout, pageTurnDirection);
  const cachedDisplayPages = await readMangaPageLayoutManifest(manifestPath, imageEntries.length);

  if (cachedDisplayPages) {
    return cachedDisplayPages;
  }

  const pendingBuild = pendingDisplayPageBuilds.get(manifestPath);

  if (pendingBuild) {
    return pendingBuild;
  }

  const displayPageBuild = buildAndWriteMangaPageLayoutManifest(
    manifestPath,
    imageEntries,
    pageLayout,
    pageTurnDirection,
  );

  pendingDisplayPageBuilds.set(manifestPath, displayPageBuild);

  try {
    return await displayPageBuild;
  } finally {
    pendingDisplayPageBuilds.delete(manifestPath);
  }
}

function getMangaPageLayoutManifestPath(
  contentFingerprint: string,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  return path.join(
    mangaPageAssetsDirectoryPath,
    contentFingerprint,
    pageLayout,
    pageTurnDirection,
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

  return manifest.version === mangaPageLayoutManifestVersion && manifest.sourcePageCount === sourcePageCount
    ? manifest.pages
    : null;
}

async function buildAndWriteMangaPageLayoutManifest(
  manifestPath: string,
  imageEntries: JSZip.JSZipObject[],
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  const displayPages = await buildMangaReaderDisplayPages(imageEntries, pageLayout, pageTurnDirection);
  const manifest: MangaPageLayoutManifest = {
    pages: displayPages,
    sourcePageCount: imageEntries.length,
    version: mangaPageLayoutManifestVersion,
  };

  await fs.promises.mkdir(path.dirname(manifestPath), {recursive: true});
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest));

  return displayPages;
}
