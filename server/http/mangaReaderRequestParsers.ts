import type {MangaReaderPageTurnDirection, MangaReaderResolvedPageLayout} from '../types.js';

export interface MangaReaderOptions {
  doublePageIncludesCover: boolean;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
}

export function parseMangaReaderOptions(input: {
  doublePageIncludesCover?: unknown;
  pageLayout?: unknown;
  pageTurnDirection?: unknown;
}): {success: true; data: MangaReaderOptions} | {success: false; error: string} {
  const pageLayout = parseMangaReaderPageLayout(input.pageLayout);
  const pageTurnDirection = parseMangaReaderPageTurnDirection(input.pageTurnDirection);
  const doublePageIncludesCover = parseMangaReaderDoublePageIncludesCover(
    input.doublePageIncludesCover,
  );

  if (!pageLayout || !pageTurnDirection || doublePageIncludesCover === null) {
    return {success: false, error: 'Manga reader page layout is invalid.'};
  }

  return {
    success: true,
    data: {doublePageIncludesCover, pageLayout, pageTurnDirection},
  };
}

export function parseMangaPageIndex(value: string | undefined) {
  if (value === undefined) {
    return null;
  }

  const pageIndex = Number(value);

  return Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex : null;
}

function parseMangaReaderPageLayout(value: unknown): MangaReaderResolvedPageLayout | null {
  if (value === undefined) {
    return 'original';
  }

  return value === 'original' || value === 'single' || value === 'double' ? value : null;
}

function parseMangaReaderPageTurnDirection(value: unknown): MangaReaderPageTurnDirection | null {
  if (value === undefined) {
    return 'rightToLeft';
  }

  return value === 'rightToLeft' || value === 'leftToRight' ? value : null;
}

function parseMangaReaderDoublePageIncludesCover(value: unknown) {
  if (value === undefined) {
    return false;
  }

  if (value === 'true') {
    return true;
  }

  return value === 'false' ? false : null;
}
