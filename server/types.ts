export const shelfBookTypes = ['Novel', 'Manga', 'Comic'] as const;

export type ShelfBookType = (typeof shelfBookTypes)[number];

export interface CreateShelfInput {
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
}

export interface UpdateShelfInput extends CreateShelfInput {}

export interface ShelfRecord {
  id: string;
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
  createdAt: string;
  updatedAt: string;
}

export type BookFileSourceType = 'upload' | 'watch';

export interface BookRecord {
  id: string;
  shelfId: string;
  contentFingerprint: string;
  title: string;
  author: string;
  cover: string;
  coverThumbnail: string;
  description: string;
  publisher: string;
  language: string;
  publishedAt: string;
  isbn: string;
  subjects: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BookFileRecord {
  id: string;
  bookId: string;
  shelfId: string;
  storedPath: string;
  sourceType: BookFileSourceType;
  fileName: string;
  fileSize: number;
  fileMtime: number;
  contentFingerprint: string;
  isMissing: boolean;
  lastScannedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface DirectoryEntry {
  name: string;
  relativePath: string;
}

export interface DirectoryBrowseResult {
  currentPath: string;
  directories: DirectoryEntry[];
  parentPath: string | null;
}

export interface UploadedShelfFile {
  fileName: string;
  size: number;
  storedPath: string;
}

export interface CatalogLibraryBookRecord {
  id: string;
  title: string;
  author: string;
  cover: string;
  coverThumbnail?: string;
  description?: string;
  publisher?: string;
  language?: string;
  publishedAt?: string;
  isbn?: string;
  subjects?: string[];
  progress?: number;
  chapter?: string;
  lastRead?: string;
  lastReadChapterId?: string;
  lastReadParagraphIndex?: number;
  lastReadParagraphOffsetPx?: number;
}

export interface CatalogBookRecord {
  id: string;
  shelfId: string;
  title: string;
  author: string;
  cover: string;
  coverThumbnail?: string;
  description?: string;
  publisher?: string;
  language?: string;
  publishedAt?: string;
  isbn?: string;
  subjects?: string[];
  updatedAt: string;
}

export interface ShelfCollectionSummaryRecord {
  id: string;
  name: string;
  sourceType: BookFileSourceType;
  bookCount: number;
  cover: string;
  covers: string[];
}

export interface ShelfCollectionDetailRecord extends ShelfCollectionSummaryRecord {
  books: CatalogLibraryBookRecord[];
}

export interface CoverPreviewBatchPayload {
  covers: string[];
}

export interface RecentCatalogBookRecord extends CatalogBookRecord {
  added: string;
}

export interface ReaderChapterRecord {
  id: string;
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

export type ReaderSelectionMenuActionId = 'copy' | 'search' | 'chatgpt' | 'share' | 'translate';

export interface ReaderSelectionMenuActionSettingsRecord {
  enabled: boolean;
  id: ReaderSelectionMenuActionId;
}

export interface ReaderSelectionMenuSettingsRecord {
  actions: ReaderSelectionMenuActionSettingsRecord[];
  chatGptPrompt: string;
}

export type TranslationProvider = 'none' | 'openai' | 'deeplx';

export interface TranslationSettingsStatusRecord {
  apiKeyConfigured: boolean;
  apiKeyMasked: string;
  baseUrl: string;
  deeplxApiKeyConfigured: boolean;
  deeplxApiKeyMasked: string;
  deeplxBaseUrl: string;
  fullTextLoggingEnabled: boolean;
  model: string;
  openAiApiKeyConfigured: boolean;
  openAiApiKeyMasked: string;
  openAiBaseUrl: string;
  provider: TranslationProvider;
  targetLang: string;
}

export interface TranslationSettingsInputRecord {
  apiKey?: string;
  baseUrl: string;
  fullTextLoggingEnabled: boolean;
  model: string;
  provider: TranslationProvider;
  targetLang: string;
}

export type PluginCategory = 'file' | 'metadata' | 'reader';

export interface PluginDescriptor {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  configured?: boolean;
  enabled: boolean;
  locked: boolean;
  builtIn: boolean;
}

export interface PluginSettingsRecord {
  enabledPluginIds: string[];
}

export type MetadataScrapeSourceId = 'file-metadata' | 'rakuten-books';

export interface MetadataBookItemRecord {
  bookFileId: string;
  bookId: string;
  shelfId: string;
  shelfName: string;
  seriesName: string;
  fileName: string;
  storedPath: string;
  currentMetadata: {
    title: string;
    author: string;
    cover: string;
    coverThumbnail: string;
    description: string;
    publisher: string;
    language: string;
    publishedAt: string;
    isbn: string;
    subjects: string[];
  };
}

export interface MetadataScrapeResultRecord {
  bookFileId: string;
  bookId: string;
  status: 'applied' | 'error' | 'skipped';
  error?: string;
  previousMetadata: MetadataBookItemRecord['currentMetadata'];
  scrapedMetadata?: MetadataBookItemRecord['currentMetadata'];
}

export type EditableBookMetadata = MetadataBookItemRecord['currentMetadata'];

export interface MetadataScrapeCandidateRecord {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: MetadataBookItemRecord['currentMetadata'];
  sourceId: MetadataScrapeSourceId;
}

export interface ReadingProgressRecord {
  bookId: string;
  chapterId: string;
  chapterTitle: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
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
}

export interface ReadingBookRecord extends CatalogLibraryBookRecord {
  progress: number;
  chapter: string;
  lastRead: string;
  lastReadChapterId: string;
  lastReadParagraphIndex: number;
  lastReadParagraphOffsetPx: number;
}

export interface LibraryCatalogPayload {
  shelves: ShelfRecord[];
  shelfBooksByShelfId: Record<string, CatalogLibraryBookRecord[]>;
  shelfCollectionsByShelfId: Record<string, ShelfCollectionSummaryRecord[]>;
  shelfStandaloneBooksByShelfId: Record<string, CatalogLibraryBookRecord[]>;
  currentlyReading: ReadingBookRecord | null;
  favoriteBooksByShelfId: Record<string, CatalogLibraryBookRecord[]>;
  recentlyReading: ReadingBookRecord[];
  recentlyAdded: Array<{
    id: string;
    title: string;
    author: string;
    cover: string;
    coverThumbnail?: string;
    description?: string;
    publisher?: string;
    language?: string;
    publishedAt?: string;
    isbn?: string;
    subjects?: string[];
    added: string;
  }>;
}

export interface ShelfScanResult {
  scannedFileCount: number;
  importedBookCount: number;
  updatedFileCount: number;
  unchangedFileCount: number;
  duplicateFileCount: number;
  missingFileCount: number;
  skippedFileCount: number;
  errors: string[];
}
