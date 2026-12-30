import type {NavigationEntry, SeriesBook, VolumeInfo} from '@shared/library/bookNavigation.js';
import type {BookBase} from './bookTypes';

export interface TocChapter {
  id: string;
  title: string;
  majorTitle?: string;
  isActive: boolean;
  pageCount?: number;
}

export interface ReaderVolumeItem {
  id: string;
  title: string;
  subtitle?: string;
  detail?: string;
  coverThumbnail?: string;
  isActive: boolean;
}

export interface ReaderBookPayload {
  navigation?: NavigationEntry[];
  series?: SeriesBook[];
  bookId: string;
  contentRevision: string;
  title: string;
  author: string;
  chapters: Array<{
    id: string;
    majorTitle?: string;
    title: string;
    order: number;
  }>;
  selectedChapterId: string;
  selectedChapterTitle: string;
  chapterParagraphs: string[];
  // The book's stylesheets scoped to the reader content; paragraphs carry the matching markup.
  bookStylesheet: string;
}

export interface ReaderChapterContent {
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
  chapters: ReaderBookPayload['chapters'];
  chapterContents: ReaderChapterContent[];
  // Repeated so preloaded chapters carry the stylesheet too.
  bookStylesheet: string;
}

export interface BookChapter {
  volume?: VolumeInfo;
  metadata?: Partial<Pick<BookBase,
    'title' | 'author' | 'description' | 'language' | 'publisher' | 'publishedAt' | 'isbn' | 'subjects'>>;
  navigation?: NavigationEntry[];
  coverThumbnail?: string;
  id: string;
  isCompleted?: boolean;
  majorTitle?: string;
  title: string;
  order: number;
  pageCount?: number;
}

export type MangaVolumeCompletionScope = 'through' | 'volume';

export interface BookChaptersPayload {
  series?: SeriesBook[];
  navigation?: NavigationEntry[];
  currentVolumeId?: string;
  bookId: string;
  chapters: BookChapter[];
}

export interface MangaReaderPageCrop {
  height: number;
  left: number;
  top: number;
  width: number;
}

export interface MangaReaderPagePart {
  crop?: MangaReaderPageCrop;
  height: number;
  imageUrl: string;
  width: number;
}

export interface MangaReaderPage {
  height: number;
  imageUrl: string;
  index: number;
  parts?: MangaReaderPagePart[];
  sourcePageIndexes: number[];
  width: number;
}

export interface MangaReaderPayload {
  author: string;
  bookId: string;
  contentRevision: string;
  pages: MangaReaderPage[];
  readerKind: 'manga';
  selectedVolumeId: string;
  selectedVolumeTitle: string;
  series?: SeriesBook[];
  title: string;
  volumes: BookChapter[];
}

export interface ReaderCacheSettings {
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

export interface ReaderHorizontalScrollMargins {
  left: number;
  right: number;
  locked: boolean;
}

export interface ReaderVerticalScrollMargins {
  bottom: number;
  locked: boolean;
  top: number;
}

export interface ReaderPageTurnMargins {
  bottom: number;
  horizontalLocked: boolean;
  left: number;
  right: number;
  top: number;
  verticalLocked: boolean;
}

export interface ReaderAppearanceSettings {
  backgroundColor: ReaderBackgroundTheme;
  contentWidth: number;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  doubleClickFullscreenMode: boolean;
  horizontalPageTurnMargins: ReaderPageTurnMargins;
  horizontalScrollMargins: ReaderHorizontalScrollMargins;
  letterSpacing: number;
  lineHeight: number;
  paragraphSpacing: number;
  readingDirection: ReaderReadingDirection;
  readingMode: ReaderReadingMode;
  textColor: ReaderColorTheme;
  verticalPageTurnMargins: ReaderPageTurnMargins;
  verticalScrollMargins: ReaderVerticalScrollMargins;
}

export type MangaReaderBackgroundColor = 'white' | 'gray' | 'black';
export type MangaReaderReadingMode = 'scroll' | 'pageTurn';
export type MangaReaderPageTurnDirection = 'rightToLeft' | 'leftToRight';
export type MangaReaderPageLayoutMode = 'adaptive' | 'original' | 'single' | 'double';
export type MangaReaderResolvedPageLayout = Exclude<MangaReaderPageLayoutMode, 'adaptive'>;

export interface MangaReaderAppearanceSettings {
  backgroundColor: MangaReaderBackgroundColor;
  doubleClickFullscreenMode: boolean;
  doublePageIncludesCover: boolean;
  pageLayoutMode: MangaReaderPageLayoutMode;
  pageScale: number;
  pageTurnDirection: MangaReaderPageTurnDirection;
  readingMode: MangaReaderReadingMode;
}

export type ReaderSelectionMenuActionId = 'copy' | 'search' | 'chatgpt' | 'share' | 'translate';

export interface ReaderSelectionMenuActionSettings {
  enabled: boolean;
  id: ReaderSelectionMenuActionId;
}

export interface ReaderSelectionMenuSettings {
  actions: ReaderSelectionMenuActionSettings[];
  chatGptPrompt: string;
}

export type TranslationProvider = 'none' | 'openai' | 'gemini' | 'deeplx';

export interface TranslationSettings {
  apiKeyConfigured: boolean;
  apiKeyMasked: string;
  baseUrl: string;
  defaultModel: string;
  deeplxApiKeyConfigured: boolean;
  deeplxApiKeyMasked: string;
  deeplxBaseUrl: string;
  geminiApiKeyConfigured: boolean;
  geminiApiKeyMasked: string;
  geminiBaseUrl: string;
  geminiDefaultModel: string;
  geminiModels: string[];
  models: string[];
  openAiApiKeyConfigured: boolean;
  openAiApiKeyMasked: string;
  openAiBaseUrl: string;
  openAiDefaultModel: string;
  openAiModels: string[];
  provider: TranslationProvider;
  targetLang: string;
}

export interface UpdateTranslationSettingsRequest {
  apiKey?: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  provider: TranslationProvider;
  targetLang: string;
}

export interface ReaderSelectionTranslationRequest {
  bookId?: string;
  mangaImage?: {
    doublePageIncludesCover: boolean;
    pageIndex: number;
    pageLayout: MangaReaderResolvedPageLayout;
    pageTurnDirection: MangaReaderPageTurnDirection;
    volumeId: string;
  };
  model?: string;
  prompt?: string;
  selectedText: string;
}

export interface ReadingProgress {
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

export interface UpdateReadingProgressRequest {
  chapterId: string;
  chapterTitle: string;
  contentRevision: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
  expectedUpdatedAt?: string | null;
}

export interface SeriesResumeTarget {
  changed: boolean;
  progress: ReadingProgress | null;
  requestedBookId: string;
  targetBookId: string;
}

export type ReaderBootstrapAppearance =
  | {
    bookType: 'novel';
    globalSettings: ReaderAppearanceSettings;
    shelfSettings: ReaderAppearanceSettings | null;
  }
  | {
    bookType: 'manga';
    globalSettings: MangaReaderAppearanceSettings;
    shelfSettings: MangaReaderAppearanceSettings | null;
  };

export interface ReaderBootstrapPayload {
  appearance: ReaderBootstrapAppearance;
  book: import('./bookTypes').LibraryBook;
  cacheSettings: ReaderCacheSettings;
  changed: boolean;
  progress: ReadingProgress | null;
  reader: ReaderBookPayload | MangaReaderPayload;
  requestedBookId: string;
  resolvedMangaOptions?: {
    doublePageIncludesCover: boolean;
    pageLayout: MangaReaderResolvedPageLayout;
    pageTurnDirection: MangaReaderPageTurnDirection;
  };
  targetBookId: string;
}
