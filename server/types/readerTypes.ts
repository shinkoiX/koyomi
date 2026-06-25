export interface ReaderChapterRecord {
  id: string;
  majorTitle?: string;
  title: string;
  order: number;
}

export interface ReaderBookPayload {
  bookId: string;
  title: string;
  author: string;
  chapters: ReaderChapterRecord[];
  selectedChapterId: string;
  selectedChapterTitle: string;
  chapterParagraphs: string[];
}

export interface ReaderChapterContentRecord {
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
}

export interface ReaderBookChaptersPayload {
  bookId: string;
  title: string;
  author: string;
  chapters: ReaderChapterRecord[];
  chapterContents: ReaderChapterContentRecord[];
}

export interface BookChaptersPayload {
  bookId: string;
  chapters: ReaderChapterRecord[];
}

export interface ReaderCacheSettingsRecord {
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

export interface ReaderAppearanceSettingsRecord {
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

export interface UpdateReadingProgressInput {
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
}
