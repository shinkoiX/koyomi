export interface TocChapter {
  id: string;
  title: string;
  majorTitle?: string;
  isActive: boolean;
}

export interface ReaderBookPayload {
  bookId: string;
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
}

export interface ReaderChapterContent {
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
}

export interface ReaderBookChaptersPayload {
  bookId: string;
  title: string;
  author: string;
  chapters: ReaderBookPayload['chapters'];
  chapterContents: ReaderChapterContent[];
}

export interface BookChapter {
  id: string;
  majorTitle?: string;
  title: string;
  order: number;
}

export interface BookChaptersPayload {
  bookId: string;
  chapters: BookChapter[];
}

export interface ReaderCacheSettings {
  imageCacheLimitMb: number;
  textCacheLimitMb: number;
  preloadAheadChapterCount: number;
  preloadBehindChapterCount: number;
  imageWarmAheadChapterCount: number;
  imageKeepBehindChapterCount: number;
}

export type ReaderFontFamily = 'serif' | 'sans' | 'mono';
export type ReaderColorTheme = 'primary' | 'secondary' | 'tertiary' | 'white';
export type ReaderBackgroundTheme = 'light' | 'warm' | 'dark';
export type ReaderReadingDirection = 'horizontal' | 'vertical';
export type ReaderReadingMode = 'scroll' | 'pageTurn';

export interface ReaderAppearanceSettings {
  backgroundColor: ReaderBackgroundTheme;
  contentWidth: number;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  horizontalMarginLeft: number;
  horizontalMarginRight: number;
  horizontalMarginsLocked: boolean;
  letterSpacing: number;
  lineHeight: number;
  paragraphSpacing: number;
  readingDirection: ReaderReadingDirection;
  readingMode: ReaderReadingMode;
  textColor: ReaderColorTheme;
  verticalMarginBottom: number;
  verticalMarginsLocked: boolean;
  verticalMarginTop: number;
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

export type TranslationProvider = 'none' | 'openai' | 'deeplx';

export interface TranslationSettings {
  apiKeyConfigured: boolean;
  apiKeyMasked: string;
  baseUrl: string;
  deeplxApiKeyConfigured: boolean;
  deeplxApiKeyMasked: string;
  deeplxBaseUrl: string;
  model: string;
  openAiApiKeyConfigured: boolean;
  openAiApiKeyMasked: string;
  openAiBaseUrl: string;
  provider: TranslationProvider;
  targetLang: string;
}

export interface UpdateTranslationSettingsRequest {
  apiKey?: string;
  baseUrl: string;
  model: string;
  provider: TranslationProvider;
  targetLang: string;
}

export interface ReaderSelectionTranslationRequest {
  bookId?: string;
  selectedText: string;
}

export interface ReadingProgress {
  bookId: string;
  chapterId: string;
  chapterTitle: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
  pageCount: number | null;
  pageFlow: 'horizontal' | 'vertical' | null;
  pageIndex: number | null;
  pageLayoutKey: string | null;
  updatedAt: string;
}

export interface UpdateReadingProgressRequest {
  chapterId: string;
  chapterTitle: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
  pageCount: number | null;
  pageFlow: 'horizontal' | 'vertical' | null;
  pageIndex: number | null;
  pageLayoutKey: string | null;
}
