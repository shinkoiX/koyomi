export const shelfBookTypes = ['NovelPublished', 'NovelWeb', 'Manga'] as const;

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
  serialUrl: string;
  serialStartedAt: string;
  serialUpdatedAt: string;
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
  status: 'uploaded' | 'skipped';
  storedPath: string;
}

export interface UploadPreviewCandidate {
  contentHash: string;
  relativePath: string;
  size: number;
}

export interface UploadPreviewItem {
  relativePath: string;
  size: number;
  status: 'upload' | 'skip';
  storedPath: string;
}

export interface UploadPreviewPayload {
  items: UploadPreviewItem[];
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
  serialUrl?: string;
  serialStartedAt?: string;
  serialUpdatedAt?: string;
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
  serialUrl?: string;
  serialStartedAt?: string;
  serialUpdatedAt?: string;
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
export type PluginCapability = 'configuration' | 'metadata-candidates' | 'metadata-scrape' | 'subscription-tracking';

export interface PluginConfigFieldDescriptor {
  id: string;
  label: string;
  inputType: 'password' | 'text';
}

export interface PluginConfigDescriptor {
  title: string;
  fields: PluginConfigFieldDescriptor[];
}

export interface PluginConfigStatusRecord {
  configured: boolean;
  [key: string]: boolean | number | string;
}

export interface PluginDescriptor {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  capabilities: PluginCapability[];
  config?: PluginConfigDescriptor;
  configured?: boolean;
  enabled: boolean;
  locked: boolean;
  builtIn: boolean;
  trackingUrlLabel?: string;
  trackingUrlPlaceholder?: string;
}

export interface PluginSettingsRecord {
  enabledPluginIds: string[];
}

export interface TrackingSubscriptionRecord {
  id: string;
  pluginId: string;
  externalId: string;
  externalUrl: string;
  title: string;
  shelfId: string;
  shelfName: string;
  bookId: string | null;
  bookTitle: string | null;
  enabled: boolean;
  lastCheckedAt: string;
  lastDownloadJobId: string;
  lastUpdateError: string;
  lastUpdateStatus: TrackingUpdateStatus;
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  remoteUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingSubscriptionsPayload {
  subscriptions: TrackingSubscriptionRecord[];
  shelves: ShelfRecord[];
}

export interface TrackingSettingsRecord {
  downloadConcurrency: number;
  downloadIntervalMs: number;
  updateIntervalMinutes: number;
}

export interface CreateTrackingSubscriptionInput {
  shelfId: string;
  url: string;
}

export interface UpdateTrackingSubscriptionInput {
  enabled: boolean;
}

export type TrackingUpdateStatus = 'never' | 'checked' | 'update-found' | 'download-started' | 'error';

export type TrackingDownloadJobStatus = 'pending' | 'running' | 'completed' | 'error';

export interface TrackingDownloadJobRecord {
  id: string;
  pluginId: string;
  subscriptionId: string;
  status: TrackingDownloadJobStatus;
  error: string;
  outputPath: string;
  downloadedEpisodeCount: number;
  totalEpisodeCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
}

export type MetadataScrapeSourceId = string;

export interface MetadataScrapeSourceRecord {
  id: MetadataScrapeSourceId;
  name: string;
  supportsCandidates: boolean;
}

export interface MetadataBookItemRecord {
  bookFileId: string;
  bookId: string;
  shelfId: string;
  shelfBookType: ShelfBookType;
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
    serialUrl: string;
    serialStartedAt: string;
    serialUpdatedAt: string;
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

export type MetadataScrapeJobStatus = 'pending' | 'running' | 'completed';
export type MetadataScrapeJobItemStatus = 'pending' | 'running' | 'applied' | 'error' | 'skipped';

export interface MetadataScrapeJobItemRecord {
  id: string;
  jobId: string;
  bookFileId: string;
  bookId: string;
  fileName: string;
  status: MetadataScrapeJobItemStatus;
  error: string;
  previousMetadata: MetadataBookItemRecord['currentMetadata'];
  scrapedMetadata: MetadataBookItemRecord['currentMetadata'] | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
}

export interface MetadataScrapeJobRecord {
  id: string;
  sourceId: MetadataScrapeSourceId;
  status: MetadataScrapeJobStatus;
  totalCount: number;
  completedCount: number;
  appliedCount: number;
  errorCount: number;
  skippedCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
  expiresAt: string;
  items: MetadataScrapeJobItemRecord[];
}

export interface MetadataScrapeJobSummaryRecord {
  id: string;
  sourceId: MetadataScrapeSourceId;
  status: MetadataScrapeJobStatus;
  totalCount: number;
  completedCount: number;
  appliedCount: number;
  errorCount: number;
  skippedCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
  expiresAt: string;
}

export interface MetadataScrapeJobCreatedRecord {
  job: MetadataScrapeJobRecord;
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
    serialUrl?: string;
    serialStartedAt?: string;
    serialUpdatedAt?: string;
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

export type NotificationType = 'shelf-scan' | 'metadata-scrape' | 'shelf-upload' | 'tracking-update';
export type NotificationSeverity = 'success' | 'warning' | 'error' | 'info';

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  data: Record<string, unknown>;
  readAt: string;
  createdAt: string;
  expiresAt: string;
}

export interface CreateNotificationInput {
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  relatedId?: string;
}
