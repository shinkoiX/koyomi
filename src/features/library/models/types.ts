export const shelfBookTypes = ['NovelPublished', 'NovelWeb', 'Manga'] as const;

export type ShelfBookType = (typeof shelfBookTypes)[number];

export interface Shelf {
  id: string;
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShelfCard {
  id: string;
  name: string;
  bookType: ShelfBookType;
  cover: string;
  covers: string[];
  count: number;
}

export interface CreateShelfRequest {
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
}

export interface UpdateShelfRequest extends CreateShelfRequest {}

export interface ShelfDto extends Shelf {}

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

export interface ScanShelfResult {
  scannedFileCount: number;
  importedBookCount: number;
  updatedFileCount: number;
  unchangedFileCount: number;
  duplicateFileCount: number;
  missingFileCount: number;
  skippedFileCount: number;
  errors: string[];
}

export interface BookBase {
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
}

export interface LibraryBook extends BookBase {
  likes?: string;
  views?: string;
  avatar?: string;
  badge?: string;
  progress?: number;
  chapter?: string;
  lastRead?: string;
  lastReadChapterId?: string;
  lastReadParagraphIndex?: number;
  lastReadParagraphOffsetPx?: number;
}

export type ShelfBooksByShelfId = Record<string, LibraryBook[]>;

export interface ShelfCollectionSummary {
  id: string;
  name: string;
  sourceType: 'upload' | 'watch';
  bookCount: number;
  cover: string;
  covers: string[];
}

export interface ShelfCollectionDetail extends ShelfCollectionSummary {
  books: LibraryBook[];
}

export interface CoverPreviewBatch {
  covers: string[];
}

export type ShelfCollectionsByShelfId = Record<string, ShelfCollectionSummary[]>;

export interface LibraryCollectionItem extends ShelfCollectionSummary {
  shelfId: string;
}

export interface ReadingBook extends BookBase {
  progress: number;
  chapter: string;
  lastRead: string;
  lastReadChapterId: string;
  lastReadParagraphIndex: number;
  lastReadParagraphOffsetPx: number;
  likes?: string;
  views?: string;
}

export interface RecentBook extends BookBase {
  added: string;
}

export type SelectableBook = ReadingBook | LibraryBook | RecentBook;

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
  fullTextLoggingEnabled: boolean;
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
  fullTextLoggingEnabled: boolean;
  model: string;
  provider: TranslationProvider;
  targetLang: string;
}

export interface ReaderSelectionTranslationRequest {
  bookId?: string;
  selectedText: string;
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

export interface PluginSettings {
  enabledPluginIds: string[];
  plugins: PluginDescriptor[];
}

export interface PluginConfigStatus {
  configured: boolean;
  [key: string]: boolean | number | string;
}

export type UpdatePluginConfigRequest = Record<string, string>;

export interface TrackingSubscription {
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
  lastUpdateStatus: 'never' | 'checked' | 'update-found' | 'download-started' | 'error';
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  remoteUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingSubscriptionsPayload {
  subscriptions: TrackingSubscription[];
  shelves: Shelf[];
}

export interface TrackingSettings {
  downloadConcurrency: number;
  downloadIntervalMs: number;
  updateIntervalMinutes: number;
}

export interface CreateTrackingSubscriptionRequest {
  shelfId: string;
  url: string;
}

export interface UpdateTrackingSubscriptionRequest {
  enabled: boolean;
}

export type TrackingDownloadJobStatus = 'pending' | 'running' | 'completed' | 'error';

export interface TrackingDownloadJob {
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

export interface TrackingDownloadJobPayload {
  job: TrackingDownloadJob;
}

export type MetadataScrapeSourceId = string;

export interface BookMetadataSnapshot {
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
}

export interface MetadataScrapeSource {
  id: MetadataScrapeSourceId;
  name: string;
  supportsCandidates: boolean;
}

export interface MetadataBookItem {
  bookFileId: string;
  bookId: string;
  shelfId: string;
  shelfBookType: ShelfBookType;
  shelfName: string;
  seriesName: string;
  fileName: string;
  storedPath: string;
  currentMetadata: BookMetadataSnapshot;
}

export type UpdateBookMetadataRequest = BookMetadataSnapshot;

export interface MetadataBooksPayload {
  books: MetadataBookItem[];
  sources: MetadataScrapeSource[];
}

export interface MetadataScrapeResult {
  bookFileId: string;
  bookId: string;
  status: 'applied' | 'error' | 'skipped';
  error?: string;
  previousMetadata: BookMetadataSnapshot;
  scrapedMetadata?: BookMetadataSnapshot;
}

export type MetadataScrapeJobStatus = 'pending' | 'running' | 'completed';
export type MetadataScrapeJobItemStatus = 'pending' | 'running' | 'applied' | 'error' | 'skipped';

export interface MetadataScrapeJobItem {
  id: string;
  jobId: string;
  bookFileId: string;
  bookId: string;
  fileName: string;
  status: MetadataScrapeJobItemStatus;
  error: string;
  previousMetadata: BookMetadataSnapshot;
  scrapedMetadata: BookMetadataSnapshot | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
}

export interface MetadataScrapeJob {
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
  items: MetadataScrapeJobItem[];
}

export interface MetadataScrapeJobSummary {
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

export interface MetadataScrapeJobPayload {
  job: MetadataScrapeJob;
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

export interface NotificationsPayload {
  notifications: NotificationRecord[];
  unreadCount: number;
}

export interface NotificationPayload {
  notification: NotificationRecord;
}

export interface CreateUploadNotificationRequest {
  kind: 'shelf-upload';
  failedCount: number;
  shelfId: string;
  shelfName: string;
  successCount: number;
  target: 'files' | 'collection';
  totalCount: number;
}

export interface CreateShelfScanSummaryNotificationRequest {
  kind: 'shelf-scan-summary';
  duplicateFileCount: number;
  errorCount: number;
  failedShelfCount: number;
  importedBookCount: number;
  missingFileCount: number;
  scannedFileCount: number;
  shelfCount: number;
  skippedFileCount: number;
  unchangedFileCount: number;
  updatedFileCount: number;
}

export interface MetadataScrapeJobsPayload {
  jobs: MetadataScrapeJobSummary[];
}

export interface MetadataScrapeCandidate {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: BookMetadataSnapshot;
  sourceId: MetadataScrapeSourceId;
}

export interface MetadataCandidateSearchRequest {
  author: string;
  bookFileId: string;
  isbn: string;
  sourceId: MetadataScrapeSourceId;
  title: string;
}

export interface MetadataCandidateSearchPayload {
  candidates: MetadataScrapeCandidate[];
}

export interface ReadingProgress {
  bookId: string;
  chapterId: string;
  chapterTitle: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
  updatedAt: string;
}

export interface UpdateReadingProgressRequest {
  chapterId: string;
  chapterTitle: string;
  paragraphIndex: number;
  paragraphOffsetPx: number;
  chapterProgress: number;
  bookProgress: number;
}

export interface LibraryCatalog {
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelfCollectionsByShelfId: ShelfCollectionsByShelfId;
  shelfStandaloneBooksByShelfId: ShelfBooksByShelfId;
  favoriteBooksByShelfId: ShelfBooksByShelfId;
  recentlyAdded: RecentBook[];
  currentlyReading: ReadingBook | null;
  recentlyReading: ReadingBook[];
}

export interface LibraryCatalogPayload {
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelfCollectionsByShelfId: ShelfCollectionsByShelfId;
  shelfStandaloneBooksByShelfId: ShelfBooksByShelfId;
  currentlyReading: ReadingBook | null;
  favoriteBooksByShelfId: ShelfBooksByShelfId;
  recentlyReading: ReadingBook[];
  recentlyAdded: RecentBook[];
}

export type BookSearchResult = LibraryBook;

export type LibraryView = 'home' | 'shelf' | 'book';
