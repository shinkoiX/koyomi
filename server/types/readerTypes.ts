import type {NavigationEntry, SeriesBook, VolumeInfo} from '../../shared/library/bookNavigation.js';
import type {CompanionFields} from '../metadata/companionTypes.js';

export interface ReaderChapterRecord {
  volume?: VolumeInfo;
  metadata?: CompanionFields;
  navigation?: NavigationEntry[];
  coverThumbnail?: string;
  id: string;
  isCompleted?: boolean;
  majorTitle?: string;
  title: string;
  order: number;
  pageCount?: number;
}

export interface ReaderBookPayload {
  navigation?: NavigationEntry[];
  series?: SeriesBook[];
  bookId: string;
  contentRevision: string;
  title: string;
  author: string;
  chapters: ReaderChapterRecord[];
  selectedChapterId: string;
  selectedChapterTitle: string;
  chapterParagraphs: string[];
  // The book's stylesheets scoped to the reader content; paragraphs carry the matching markup.
  bookStylesheet: string;
}

export interface ReaderChapterContentRecord {
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
}

export interface ReaderBookChaptersPayload {
  navigation?: NavigationEntry[];
  bookId: string;
  contentRevision: string;
  title: string;
  author: string;
  chapters: ReaderChapterRecord[];
  chapterContents: ReaderChapterContentRecord[];
  // Repeated so preloaded chapters carry the stylesheet too.
  bookStylesheet: string;
}

export interface BookChaptersPayload {
  series?: SeriesBook[];
  navigation?: NavigationEntry[];
  currentVolumeId?: string;
  currentPageIndex?: number;
  bookId: string;
  chapters: ReaderChapterRecord[];
}

export interface MangaReaderPageCropRecord {
  height: number;
  left: number;
  top: number;
  width: number;
}

export interface MangaReaderPagePartRecord {
  crop?: MangaReaderPageCropRecord;
  height: number;
  imageUrl: string;
  width: number;
}

export interface MangaReaderPageRecord {
  height: number;
  imageUrl: string;
  index: number;
  parts?: MangaReaderPagePartRecord[];
  sourcePageIndexes: number[];
  width: number;
}

export interface MangaReaderPayload {
  author: string;
  bookId: string;
  contentRevision: string;
  pages: MangaReaderPageRecord[];
  readerKind: 'manga';
  selectedVolumeId: string;
  selectedVolumeTitle: string;
  series?: SeriesBook[];
  title: string;
  volumes: ReaderChapterRecord[];
}

export interface ReaderCacheSettingsRecord {
  imageCacheLimitMb: number;
  textCacheLimitMb: number;
  preloadAheadChapterCount: number;
  preloadBehindChapterCount: number;
  imageWarmAheadChapterCount: number;
  imageKeepBehindChapterCount: number;
  mangaPreloadAheadPageCount: number;
  mangaKeepBehindPageCount: number;
}

export type ReaderFontFamily = 'serif' | 'sans' | 'mono';
export type ReaderColorTheme = 'primary' | 'secondary' | 'tertiary' | 'white';
export type ReaderBackgroundTheme = 'light' | 'warm' | 'dark';
export type ReaderReadingDirection = 'horizontal' | 'vertical';
export type ReaderReadingMode = 'scroll' | 'pageTurn';

export interface ReaderHorizontalScrollMarginsRecord {
  left: number;
  right: number;
  locked: boolean;
}

export interface ReaderVerticalScrollMarginsRecord {
  bottom: number;
  locked: boolean;
  top: number;
}

export interface ReaderPageTurnMarginsRecord {
  bottom: number;
  horizontalLocked: boolean;
  left: number;
  right: number;
  top: number;
  verticalLocked: boolean;
}

export interface ReaderAppearanceSettingsRecord {
  backgroundColor: ReaderBackgroundTheme;
  contentWidth: number;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  doubleClickFullscreenMode: boolean;
  horizontalPageTurnMargins: ReaderPageTurnMarginsRecord;
  horizontalScrollMargins: ReaderHorizontalScrollMarginsRecord;
  letterSpacing: number;
  lineHeight: number;
  paragraphSpacing: number;
  readingDirection: ReaderReadingDirection;
  readingMode: ReaderReadingMode;
  textColor: ReaderColorTheme;
  verticalPageTurnMargins: ReaderPageTurnMarginsRecord;
  verticalScrollMargins: ReaderVerticalScrollMarginsRecord;
}


export type MangaReaderBackgroundColor = 'white' | 'gray' | 'black';
export type MangaReaderReadingMode = 'scroll' | 'pageTurn';
export type MangaReaderPageTurnDirection = 'rightToLeft' | 'leftToRight';
export type MangaReaderPageLayoutMode = 'adaptive' | 'original' | 'single' | 'double';
export type MangaReaderResolvedPageLayout = Exclude<MangaReaderPageLayoutMode, 'adaptive'>;

export interface MangaReaderAppearanceSettingsRecord {
  backgroundColor: MangaReaderBackgroundColor;
  doubleClickFullscreenMode: boolean;
  doublePageIncludesCover: boolean;
  pageLayoutMode: MangaReaderPageLayoutMode;
  pageScale: number;
  pageTurnDirection: MangaReaderPageTurnDirection;
  readingMode: MangaReaderReadingMode;
}

export type ReaderSelectionMenuActionId = 'copy' | 'search' | 'chatgpt' | 'share' | 'translate';

export interface ReaderSelectionMenuActionSettingsRecord {
  enabled: boolean;
  id: ReaderSelectionMenuActionId;
}

export interface ReaderSelectionMenuSettingsRecord {
  actions: ReaderSelectionMenuActionSettingsRecord[];
  chatGptPrompt: string;
}

export interface ReadingProgressRecord {
  bookId: string;
  chapterId: string;
  chapterTitle: string;
  contentRevision: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
  updatedAt: string;
}

export interface UpdateReadingProgressInput {
  bookId: string;
  contentRevision: string;
  chapterId: string;
  chapterTitle: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
  expectedUpdatedAt?: string | null;
}
