import type {MangaReaderResolvedPageLayout} from '../types.js';

export const mangaPageLayoutVersion = 2;
export const mangaDoublePageCoverCacheSegment = `cover-included-v${mangaPageLayoutVersion}`;

export function shouldUseDoublePageCoverCacheSegment(
  pageLayout: MangaReaderResolvedPageLayout,
  doublePageIncludesCover: boolean,
) {
  return pageLayout === 'double' && doublePageIncludesCover;
}
