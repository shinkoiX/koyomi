import type {
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
} from '../types.js';

export interface ReaderBootstrapRequestOptions {
  chapterId?: string;
  doublePageIncludesCover?: boolean;
  pageLayout?: MangaReaderResolvedPageLayout;
  pageTurnDirection?: MangaReaderPageTurnDirection;
  resolveSeries: boolean;
  viewportWidth?: number;
  volumeId?: string;
}

export function parseReaderBootstrapRequest(input: {
  chapter?: unknown;
  doublePageIncludesCover?: unknown;
  pageLayout?: unknown;
  pageTurnDirection?: unknown;
  resolveSeries?: unknown;
  viewportWidth?: unknown;
  volume?: unknown;
}): {data: ReaderBootstrapRequestOptions; success: true} | {error: string; success: false} {
  const resolveSeries = parseOptionalBoolean(input.resolveSeries);
  const doublePageIncludesCover = parseOptionalBoolean(input.doublePageIncludesCover);
  const pageLayout = parseOptionalPageLayout(input.pageLayout);
  const pageTurnDirection = parseOptionalPageTurnDirection(input.pageTurnDirection);
  const viewportWidth = parseOptionalPositiveNumber(input.viewportWidth);

  if (
    resolveSeries === 'invalid' ||
    doublePageIncludesCover === 'invalid' ||
    pageLayout === 'invalid' ||
    pageTurnDirection === 'invalid' ||
    viewportWidth === 'invalid'
  ) {
    return {error: 'Reader bootstrap parameters are invalid.', success: false};
  }

  return {
    data: {
      chapterId: typeof input.chapter === 'string' && input.chapter.trim() ? input.chapter : undefined,
      doublePageIncludesCover,
      pageLayout,
      pageTurnDirection,
      resolveSeries: resolveSeries === true,
      viewportWidth,
      volumeId: typeof input.volume === 'string' && input.volume.trim() ? input.volume : undefined,
    },
    success: true,
  };
}

function parseOptionalBoolean(value: unknown): boolean | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return 'invalid';
}

function parseOptionalPageLayout(
  value: unknown,
): MangaReaderResolvedPageLayout | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === 'original' || value === 'single' || value === 'double') return value;
  return 'invalid';
}

function parseOptionalPageTurnDirection(
  value: unknown,
): MangaReaderPageTurnDirection | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === 'rightToLeft' || value === 'leftToRight') return value;
  return 'invalid';
}

function parseOptionalPositiveNumber(value: unknown): number | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !value.trim()) return 'invalid';
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 'invalid';
}
