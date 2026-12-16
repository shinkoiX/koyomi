import type {
  MangaReaderPage,
  MangaReaderPagePart,
  ReaderCacheSettings,
} from '@/features/library/models/types';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {buildMangaAdjacentPageImageLoadIndexes} from './mangaPageImageCache';

export interface MangaReaderPageImageLoadRequest {
  imageUrl: string;
  pageIndex: number;
  parts?: MangaReaderPagePart[];
}

export function buildMangaPageImageLoadRequests(pages: MangaReaderPage[], pageIndexes: number[]) {
  const requests: MangaReaderPageImageLoadRequest[] = [];
  const seenImageUrls = new Set<string>();

  for (const pageIndex of pageIndexes) {
    const page = pages[pageIndex];
    const imageUrl = page?.imageUrl;

    if (!imageUrl || seenImageUrls.has(imageUrl)) {
      continue;
    }

    requests.push({
      imageUrl,
      pageIndex,
      ...(page.parts?.length ? {parts: page.parts} : {}),
    });
    seenImageUrls.add(imageUrl);
  }

  return requests;
}

export function buildMangaAdjacentPageImageLoadRequests(input: {
  currentPageCount: number;
  currentPageIndex: number;
  nextVolumePages: MangaReaderPage[];
  previousVolumePages: MangaReaderPage[];
  readerCacheSettings: ReaderCacheSettings;
}) {
  const adjacentPageIndexes = buildMangaAdjacentPageImageLoadIndexes({
    aheadLimit: input.readerCacheSettings.mangaPreloadAheadPageCount,
    behindLimit: input.readerCacheSettings.mangaKeepBehindPageCount,
    currentPageCount: input.currentPageCount,
    currentPageIndex: input.currentPageIndex,
    maxAheadCount: readerCacheSettingsDefaults.mangaPreloadAheadPageCount,
    maxBehindCount: readerCacheSettingsDefaults.mangaKeepBehindPageCount,
    nextPageCount: input.nextVolumePages.length,
    previousPageCount: input.previousVolumePages.length,
  });

  return [
    ...adjacentPageIndexes.nextPageIndexes.map((pageIndex) => {
      const page = input.nextVolumePages[pageIndex];
      return {
        imageUrl: page.imageUrl,
        pageIndex: input.currentPageCount + pageIndex,
        ...(page.parts?.length ? {parts: page.parts} : {}),
      };
    }),
    ...adjacentPageIndexes.previousPageIndexes.map((pageIndex, index) => {
      const page = input.previousVolumePages[pageIndex];
      return {
        imageUrl: page.imageUrl,
        pageIndex: -index - 1,
        ...(page.parts?.length ? {parts: page.parts} : {}),
      };
    }),
  ];
}

export function dedupeMangaPageImageLoadRequests(requests: MangaReaderPageImageLoadRequest[]) {
  const dedupedRequests: MangaReaderPageImageLoadRequest[] = [];
  const seenImageUrls = new Set<string>();

  for (const request of requests) {
    if (seenImageUrls.has(request.imageUrl)) {
      continue;
    }

    dedupedRequests.push(request);
    seenImageUrls.add(request.imageUrl);
  }

  return dedupedRequests;
}
