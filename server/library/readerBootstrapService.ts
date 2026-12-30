import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {resolveSeriesResumeTarget} from '../books/seriesResumeService.js';
import {toProgressAwareBookRecord} from '../catalog/catalogReadingBooks.js';
import {getMangaReaderBook} from '../manga/mangaReaderService.js';
import {getReaderBook} from '../novels/novelReaderService.js';
import {
  getMangaReaderAppearanceSettings,
  getShelfMangaReaderAppearanceSettings,
} from '../settings/mangaReaderAppearanceSettingsRepository.js';
import {
  getReaderAppearanceSettings,
  getShelfReaderAppearanceSettings,
} from '../settings/readerAppearanceSettingsRepository.js';
import {getReaderCacheSettings} from '../settings/readerCacheSettingsRepository.js';
import type {
  CatalogLibraryBookRecord,
  MangaReaderAppearanceSettingsRecord,
  MangaReaderPageTurnDirection,
  MangaReaderPayload,
  MangaReaderResolvedPageLayout,
  ReaderAppearanceSettingsRecord,
  ReaderBookPayload,
  ReaderCacheSettingsRecord,
  ReadingProgressRecord,
} from '../types.js';
import type {ReaderBootstrapRequestOptions} from '../http/readerBootstrapRequestParsers.js';
import {getCurrentReadingProgress} from './readingProgressQueryService.js';

const adaptiveDoublePageMinWidthPx = 1024;

export interface ResolvedMangaBootstrapOptions {
  doublePageIncludesCover: boolean;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
}

export type ReaderBootstrapAppearancePayload =
  | {
    bookType: 'novel';
    globalSettings: ReaderAppearanceSettingsRecord;
    shelfSettings: ReaderAppearanceSettingsRecord | null;
  }
  | {
    bookType: 'manga';
    globalSettings: MangaReaderAppearanceSettingsRecord;
    shelfSettings: MangaReaderAppearanceSettingsRecord | null;
  };

export interface ReaderBootstrapPayload {
  appearance: ReaderBootstrapAppearancePayload;
  book: CatalogLibraryBookRecord;
  cacheSettings: ReaderCacheSettingsRecord;
  changed: boolean;
  progress: ReadingProgressRecord | null;
  reader: ReaderBookPayload | MangaReaderPayload;
  requestedBookId: string;
  resolvedMangaOptions?: ResolvedMangaBootstrapOptions;
  targetBookId: string;
}

export async function getReaderBootstrap(
  bookId: string,
  options: ReaderBootstrapRequestOptions,
): Promise<ReaderBootstrapPayload | null> {
  const resumeTarget = options.resolveSeries
    ? resolveSeriesResumeTarget(bookId)
    : (() => {
      const requestedBook = getCatalogBookById(bookId);
      if (!requestedBook) return null;
      return {
        changed: false,
        progress: getCurrentReadingProgress(bookId),
        requestedBookId: bookId,
        targetBookId: bookId,
      };
    })();

  if (!resumeTarget) {
    return null;
  }

  const targetBook = getCatalogBookById(resumeTarget.targetBookId);

  if (!targetBook) {
    return null;
  }

  const cacheSettings = getReaderCacheSettings();
  const progress = resumeTarget.progress;
  const bookRecord = toProgressAwareBookRecord(targetBook, progress);

  if (targetBook.bookType === 'Manga') {
    const globalSettings = getMangaReaderAppearanceSettings();
    const shelfSettings = getShelfMangaReaderAppearanceSettings(targetBook.shelfId);
    const effectiveSettings = shelfSettings ?? globalSettings;
    const resolvedPageLayout = options.pageLayout ?? resolveAdaptivePageLayout(
      effectiveSettings.pageLayoutMode,
      options.viewportWidth,
    );
    const resolvedDirection = options.pageTurnDirection ?? effectiveSettings.pageTurnDirection;
    const resolvedIncludeCover = resolvedPageLayout === 'double'
      ? (options.doublePageIncludesCover ?? effectiveSettings.doublePageIncludesCover)
      : false;
    const targetVolumeId = options.volumeId ?? progress?.chapterId ?? undefined;
    const reader = await getMangaReaderBook(
      targetBook.id,
      targetVolumeId,
      resolvedPageLayout,
      resolvedDirection,
      resolvedIncludeCover,
    );

    if (!reader) {
      return null;
    }

    return {
      appearance: {
        bookType: 'manga',
        globalSettings,
        shelfSettings,
      },
      book: bookRecord,
      cacheSettings,
      changed: resumeTarget.changed,
      progress,
      reader,
      requestedBookId: resumeTarget.requestedBookId,
      resolvedMangaOptions: {
        doublePageIncludesCover: resolvedIncludeCover,
        pageLayout: resolvedPageLayout,
        pageTurnDirection: resolvedDirection,
      },
      targetBookId: targetBook.id,
    };
  }

  const globalSettings = getReaderAppearanceSettings();
  const shelfSettings = getShelfReaderAppearanceSettings(targetBook.shelfId);
  const targetChapterId = options.chapterId ?? progress?.chapterId ?? undefined;
  const reader = await getReaderBook(targetBook.id, targetChapterId);

  if (!reader) {
    return null;
  }

  return {
    appearance: {
      bookType: 'novel',
      globalSettings,
      shelfSettings,
    },
    book: bookRecord,
    cacheSettings,
    changed: resumeTarget.changed,
    progress,
    reader,
    requestedBookId: resumeTarget.requestedBookId,
    targetBookId: targetBook.id,
  };
}

function resolveAdaptivePageLayout(
  pageLayoutMode: MangaReaderAppearanceSettingsRecord['pageLayoutMode'],
  viewportWidth?: number,
): MangaReaderResolvedPageLayout {
  if (pageLayoutMode !== 'adaptive') {
    return pageLayoutMode;
  }

  return viewportWidth !== undefined && viewportWidth >= adaptiveDoublePageMinWidthPx
    ? 'double'
    : 'single';
}
