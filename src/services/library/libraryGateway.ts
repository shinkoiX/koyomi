import type {
  CreateShelfRequest,
  CreateShelfScanSummaryNotificationRequest,
  CreateTrackingSubscriptionRequest,
  CreateUploadNotificationRequest,
  DirectoryBrowseResult,
  BookChaptersPayload,
  CoverPreviewBatch,
  LibraryCatalog,
  LibraryCatalogPayload,
  BookSearchResult,
  MetadataBooksPayload,
  MetadataBookItem,
  MetadataCandidateSearchPayload,
  MetadataCandidateSearchRequest,
  MetadataScrapeCandidate,
  MetadataScrapeJobPayload,
  MetadataScrapeJobsPayload,
  MetadataScrapeSourceId,
  NotificationPayload,
  NotificationsPayload,
  ReaderBookChaptersPayload,
  ReaderBookPayload,
  ReaderCacheSettings,
  ReaderSelectionTranslationRequest,
  ReaderSelectionMenuSettings,
  PluginConfigStatus,
  PluginSettings,
  ReadingProgress,
  ScanShelfResult,
  ShelfCollectionDetail,
  Shelf,
  ShelfDto,
  UpdateReadingProgressRequest,
  UpdateBookMetadataRequest,
  UploadPreviewCandidate,
  UploadPreviewPayload,
  UpdatePluginConfigRequest,
  UpdateTranslationSettingsRequest,
  UploadedShelfFile,
  UpdateShelfRequest,
  TranslationSettings,
  TrackingSubscription,
  TrackingDownloadJobPayload,
  TrackingSettings,
  TrackingSubscriptionsPayload,
  UpdateTrackingSubscriptionRequest,
} from '@/features/library/models/types';
import {mapLibraryCatalogPayload} from '@/features/library/models/catalogMapper';
import {apiRequest} from '@/services/http/apiClient';
import {getCsrfHeader, toAuthenticatedReaderResourceHtml} from '@/features/auth/models/authSession';

export interface LibraryGateway {
  browseDirectories(path: string): Promise<DirectoryBrowseResult>;
  createShelf(input: CreateShelfRequest): Promise<Shelf>;
  deleteBook(bookId: string, options: {deleteSourceFiles: boolean}): Promise<void>;
  deleteShelf(shelfId: string): Promise<void>;
  addFavoriteBook(bookId: string): Promise<void>;
  removeFavoriteBook(bookId: string): Promise<void>;
  getCatalog(): Promise<LibraryCatalog>;
  getShelfCoverPreviewBatch(
    shelfId: string,
    options?: {count?: number; excludedCovers?: string[]},
  ): Promise<CoverPreviewBatch>;
  getShelfCollectionCoverPreviewBatch(
    shelfId: string,
    collectionId: string,
    options?: {count?: number},
  ): Promise<CoverPreviewBatch>;
  getBookChapters(bookId: string): Promise<BookChaptersPayload>;
  getReaderBook(bookId: string, options?: {chapterId?: string}): Promise<ReaderBookPayload>;
  getReaderBookChapters(bookId: string, input: {chapterIds: string[]}): Promise<ReaderBookChaptersPayload>;
  getReaderCacheSettings(): Promise<ReaderCacheSettings>;
  getPluginSettings(): Promise<PluginSettings>;
  getPluginConfig(pluginId: string): Promise<PluginConfigStatus>;
  getPluginTracking(pluginId: string): Promise<TrackingSubscriptionsPayload>;
  getPluginTrackingSettings(pluginId: string): Promise<TrackingSettings>;
  getTrackingDownloadJob(pluginId: string, jobId: string): Promise<TrackingDownloadJobPayload>;
  getTranslationSettings(): Promise<TranslationSettings>;
  getMetadataBooks(): Promise<MetadataBooksPayload>;
  getReadingProgress(bookId: string): Promise<ReadingProgress | null>;
  getReaderSelectionMenuSettings(): Promise<ReaderSelectionMenuSettings>;
  getShelfCollectionDetail(
    shelfId: string,
    collectionId: string,
    options?: {force?: boolean},
  ): Promise<ShelfCollectionDetail>;
  peekShelfCollectionDetail(shelfId: string, collectionId: string): ShelfCollectionDetail | null;
  scanShelf(shelfId: string, options?: {notify?: boolean}): Promise<ScanShelfResult>;
  searchBooks(query: string, options?: {limit?: number}): Promise<BookSearchResult[]>;
  uploadShelfFile(
    shelfId: string,
    file: File,
    options?: {deferScan?: boolean; relativePath?: string},
  ): Promise<UploadedShelfFile>;
  previewShelfUploads(shelfId: string, items: UploadPreviewCandidate[]): Promise<UploadPreviewPayload>;
  createUploadNotification(input: CreateUploadNotificationRequest): Promise<NotificationPayload>;
  createShelfScanSummaryNotification(input: CreateShelfScanSummaryNotificationRequest): Promise<NotificationPayload>;
  getNotifications(): Promise<NotificationsPayload>;
  markNotificationRead(notificationId: string): Promise<NotificationPayload>;
  markAllNotificationsRead(): Promise<void>;
  deleteReadNotifications(): Promise<void>;
  updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf>;
  updateReaderCacheSettings(input: ReaderCacheSettings): Promise<ReaderCacheSettings>;
  updatePluginSettings(input: {enabledPluginIds: string[]}): Promise<PluginSettings>;
  updatePluginConfig(pluginId: string, input: UpdatePluginConfigRequest): Promise<PluginConfigStatus>;
  createTrackingSubscription(
    pluginId: string,
    input: CreateTrackingSubscriptionRequest,
  ): Promise<TrackingSubscription>;
  deleteTrackingSubscription(pluginId: string, subscriptionId: string): Promise<void>;
  updateTrackingSubscription(
    pluginId: string,
    subscriptionId: string,
    input: UpdateTrackingSubscriptionRequest,
  ): Promise<TrackingSubscription>;
  updatePluginTrackingSettings(pluginId: string, input: TrackingSettings): Promise<TrackingSettings>;
  startTrackingDownload(pluginId: string, subscriptionId: string): Promise<TrackingDownloadJobPayload>;
  updateTranslationSettings(input: UpdateTranslationSettingsRequest): Promise<TranslationSettings>;
  translateReaderSelection(
    input: ReaderSelectionTranslationRequest,
    handlers: {
      onDone: (metadata: {cacheHit: boolean}) => void;
      onError: (message: string) => void;
      onText: (text: string) => void;
    },
  ): Promise<void>;
  scrapeMetadata(input: {sourceId: MetadataScrapeSourceId; bookFileIds: string[]}): Promise<MetadataScrapeJobPayload>;
  getMetadataJob(jobId: string): Promise<MetadataScrapeJobPayload>;
  getMetadataJobs(): Promise<MetadataScrapeJobsPayload>;
  searchMetadataCandidates(input: MetadataCandidateSearchRequest): Promise<MetadataCandidateSearchPayload>;
  applyMetadataCandidate(
    bookFileId: string,
    input: {candidate: MetadataScrapeCandidate; sourceId: MetadataScrapeSourceId},
  ): Promise<MetadataBookItem>;
  updateMetadataBook(bookFileId: string, input: UpdateBookMetadataRequest): Promise<MetadataBookItem>;
  updateReadingProgress(bookId: string, input: UpdateReadingProgressRequest): Promise<ReadingProgress>;
  updateReaderSelectionMenuSettings(input: ReaderSelectionMenuSettings): Promise<ReaderSelectionMenuSettings>;
}

class ApiLibraryGateway implements LibraryGateway {
  private readonly shelfCollectionDetailCache = new Map<string, ShelfCollectionDetail>();

  async browseDirectories(path: string): Promise<DirectoryBrowseResult> {
    const searchParams = new URLSearchParams();

    if (path) {
      searchParams.set('path', path);
    }

    return apiRequest<DirectoryBrowseResult>(`/api/directories?${searchParams.toString()}`);
  }

  async getCatalog(): Promise<LibraryCatalog> {
    const catalog = await apiRequest<LibraryCatalogPayload>('/api/catalog');

    return mapLibraryCatalogPayload(catalog);
  }

  async getShelfCoverPreviewBatch(
    shelfId: string,
    options?: {count?: number; excludedCovers?: string[]},
  ): Promise<CoverPreviewBatch> {
    const query = toCoverBatchQuery(options);

    return apiRequest<CoverPreviewBatch>(`/api/shelves/${shelfId}/covers${query}`);
  }

  async getShelfCollectionCoverPreviewBatch(
    shelfId: string,
    collectionId: string,
    options?: {count?: number},
  ): Promise<CoverPreviewBatch> {
    const query = toCoverBatchQuery(options);

    return apiRequest<CoverPreviewBatch>(
      `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}/covers${query}`,
    );
  }

  async getBookChapters(bookId: string): Promise<BookChaptersPayload> {
    return apiRequest<BookChaptersPayload>(`/api/books/${bookId}/chapters`);
  }

  async addFavoriteBook(bookId: string): Promise<void> {
    await apiRequest(`/api/books/${bookId}/favorite`, {
      method: 'PUT',
    });
  }

  async removeFavoriteBook(bookId: string): Promise<void> {
    await apiRequest(`/api/books/${bookId}/favorite`, {
      method: 'DELETE',
    });
  }

  async deleteBook(bookId: string, options: {deleteSourceFiles: boolean}): Promise<void> {
    await apiRequest(`/api/books/${bookId}`, {
      body: JSON.stringify(options),
      method: 'DELETE',
    });

    this.clearShelfCollectionDetailCache();
  }

  async getReaderBook(bookId: string, options?: {chapterId?: string}): Promise<ReaderBookPayload> {
    const searchParams = new URLSearchParams();

    if (options?.chapterId) {
      searchParams.set('chapter', options.chapterId);
    }

    const query = searchParams.size > 0 ? `?${searchParams.toString()}` : '';
    return toAuthenticatedReaderBookPayload(await apiRequest<ReaderBookPayload>(`/api/books/${bookId}/reader${query}`));
  }

  async getReaderBookChapters(bookId: string, input: {chapterIds: string[]}): Promise<ReaderBookChaptersPayload> {
    return toAuthenticatedReaderBookChaptersPayload(await apiRequest<ReaderBookChaptersPayload>(`/api/books/${bookId}/reader/chapters`, {
      body: JSON.stringify(input),
      method: 'POST',
    }));
  }

  async getReaderCacheSettings(): Promise<ReaderCacheSettings> {
    return apiRequest<ReaderCacheSettings>('/api/settings/reader-cache');
  }

  async getPluginSettings(): Promise<PluginSettings> {
    return apiRequest<PluginSettings>('/api/settings/plugins');
  }

  async getPluginConfig(pluginId: string): Promise<PluginConfigStatus> {
    return apiRequest<PluginConfigStatus>(`/api/settings/plugins/${pluginId}/config`);
  }

  async getPluginTracking(pluginId: string): Promise<TrackingSubscriptionsPayload> {
    return apiRequest<TrackingSubscriptionsPayload>(`/api/plugins/${pluginId}/tracking`);
  }

  async getPluginTrackingSettings(pluginId: string): Promise<TrackingSettings> {
    return apiRequest<TrackingSettings>(`/api/plugins/${pluginId}/tracking/settings`);
  }

  async getTrackingDownloadJob(pluginId: string, jobId: string): Promise<TrackingDownloadJobPayload> {
    return apiRequest<TrackingDownloadJobPayload>(`/api/plugins/${pluginId}/tracking/download-jobs/${jobId}`);
  }

  async getTranslationSettings(): Promise<TranslationSettings> {
    return apiRequest<TranslationSettings>('/api/settings/translation');
  }

  async getMetadataBooks(): Promise<MetadataBooksPayload> {
    return apiRequest<MetadataBooksPayload>('/api/metadata/books');
  }

  async getReadingProgress(bookId: string): Promise<ReadingProgress | null> {
    return apiRequest<ReadingProgress | null>(`/api/books/${bookId}/progress`);
  }

  async getReaderSelectionMenuSettings(): Promise<ReaderSelectionMenuSettings> {
    return apiRequest<ReaderSelectionMenuSettings>('/api/settings/reader-selection-menu');
  }

  async searchBooks(query: string, options?: {limit?: number}): Promise<BookSearchResult[]> {
    const searchParams = new URLSearchParams({q: query});

    if (options?.limit !== undefined) {
      searchParams.set('limit', String(options.limit));
    }

    return apiRequest<BookSearchResult[]>(`/api/books/search?${searchParams.toString()}`);
  }

  async createShelf(input: CreateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>('/api/shelves', {
      body: JSON.stringify(input),
      method: 'POST',
    });

    this.clearShelfCollectionDetailCache();
    return shelf;
  }

  async uploadShelfFile(
    shelfId: string,
    file: File,
    options?: {deferScan?: boolean; relativePath?: string},
  ): Promise<UploadedShelfFile> {
    const uploadedFile = await apiRequest<UploadedShelfFile>(`/api/shelves/${shelfId}/upload`, {
      body: file,
      headers: {
        'Content-Type': 'application/octet-stream',
        ...(options?.deferScan ? {'X-Defer-Scan': 'true'} : {}),
        'X-Upload-Filename': encodeURIComponent(file.name),
        ...(options?.relativePath
          ? {'X-Upload-Path': encodeURIComponent(options.relativePath)}
          : {}),
      },
      method: 'POST',
    });

    this.clearShelfCollectionDetailCache();
    return uploadedFile;
  }

  async previewShelfUploads(shelfId: string, items: UploadPreviewCandidate[]): Promise<UploadPreviewPayload> {
    return apiRequest<UploadPreviewPayload>(`/api/shelves/${shelfId}/upload/preview`, {
      body: JSON.stringify({items}),
      method: 'POST',
    });
  }

  async createUploadNotification(input: CreateUploadNotificationRequest): Promise<NotificationPayload> {
    return apiRequest<NotificationPayload>('/api/notifications', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  }

  async getNotifications(): Promise<NotificationsPayload> {
    return apiRequest<NotificationsPayload>('/api/notifications');
  }

  async markNotificationRead(notificationId: string): Promise<NotificationPayload> {
    return apiRequest<NotificationPayload>(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
  }

  async markAllNotificationsRead(): Promise<void> {
    await apiRequest('/api/notifications/read-all', {
      method: 'POST',
    });
  }

  async deleteReadNotifications(): Promise<void> {
    await apiRequest('/api/notifications/read', {
      method: 'DELETE',
    });
  }

  async scanShelf(shelfId: string, options?: {notify?: boolean}): Promise<ScanShelfResult> {
    const query = options?.notify === false ? '?notify=false' : '';
    const result = await apiRequest<ScanShelfResult>(`/api/shelves/${shelfId}/scan${query}`, {
      method: 'POST',
    });

    this.clearShelfCollectionDetailCache();
    return result;
  }

  async createShelfScanSummaryNotification(
    input: CreateShelfScanSummaryNotificationRequest,
  ): Promise<NotificationPayload> {
    return apiRequest<NotificationPayload>('/api/notifications', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  }

  async getShelfCollectionDetail(
    shelfId: string,
    collectionId: string,
    options?: {force?: boolean},
  ): Promise<ShelfCollectionDetail> {
    const cacheKey = toShelfCollectionCacheKey(shelfId, collectionId);

    if (!options?.force) {
      const cachedDetail = this.shelfCollectionDetailCache.get(cacheKey);

      if (cachedDetail) {
        return cachedDetail;
      }
    }

    const detail = await apiRequest<ShelfCollectionDetail>(
      `/api/shelves/${shelfId}/collections/${encodeURIComponent(collectionId)}`,
    );

    this.shelfCollectionDetailCache.set(cacheKey, detail);
    return detail;
  }

  async updateShelf(shelfId: string, input: UpdateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>(`/api/shelves/${shelfId}`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    this.clearShelfCollectionDetailCache();
    return shelf;
  }

  async updateReaderCacheSettings(input: ReaderCacheSettings): Promise<ReaderCacheSettings> {
    return apiRequest<ReaderCacheSettings>('/api/settings/reader-cache', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async updatePluginSettings(input: {enabledPluginIds: string[]}): Promise<PluginSettings> {
    return apiRequest<PluginSettings>('/api/settings/plugins', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async updatePluginConfig(pluginId: string, input: UpdatePluginConfigRequest): Promise<PluginConfigStatus> {
    return apiRequest<PluginConfigStatus>(`/api/settings/plugins/${pluginId}/config`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async createTrackingSubscription(
    pluginId: string,
    input: CreateTrackingSubscriptionRequest,
  ): Promise<TrackingSubscription> {
    return apiRequest<TrackingSubscription>(`/api/plugins/${pluginId}/tracking/subscriptions`, {
      body: JSON.stringify(input),
      method: 'POST',
    });
  }

  async deleteTrackingSubscription(pluginId: string, subscriptionId: string): Promise<void> {
    await apiRequest(`/api/plugins/${pluginId}/tracking/subscriptions/${subscriptionId}`, {
      method: 'DELETE',
    });
  }

  async updateTrackingSubscription(
    pluginId: string,
    subscriptionId: string,
    input: UpdateTrackingSubscriptionRequest,
  ): Promise<TrackingSubscription> {
    return apiRequest<TrackingSubscription>(
      `/api/plugins/${pluginId}/tracking/subscriptions/${subscriptionId}`,
      {
        body: JSON.stringify(input),
        method: 'PATCH',
      },
    );
  }

  async updatePluginTrackingSettings(pluginId: string, input: TrackingSettings): Promise<TrackingSettings> {
    return apiRequest<TrackingSettings>(`/api/plugins/${pluginId}/tracking/settings`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async startTrackingDownload(pluginId: string, subscriptionId: string): Promise<TrackingDownloadJobPayload> {
    return apiRequest<TrackingDownloadJobPayload>(
      `/api/plugins/${pluginId}/tracking/subscriptions/${subscriptionId}/download`,
      {method: 'POST'},
    );
  }

  async updateTranslationSettings(input: UpdateTranslationSettingsRequest): Promise<TranslationSettings> {
    return apiRequest<TranslationSettings>('/api/settings/translation', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async translateReaderSelection(
    input: ReaderSelectionTranslationRequest,
    handlers: {
      onDone: (metadata: {cacheHit: boolean}) => void;
      onError: (message: string) => void;
      onText: (text: string) => void;
    },
  ): Promise<void> {
    const response = await fetch('/api/reader/translate', {
      body: JSON.stringify(input),
      credentials: 'same-origin',
      headers: {
        'Accept': 'text/event-stream',
        'Content-Type': 'application/json',
        ...getCsrfHeader(),
      },
      method: 'POST',
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null) as {error?: unknown} | null;
      handlers.onError(typeof payload?.error === 'string' ? payload.error : 'Failed to translate selected text.');
      return;
    }

    if (!response.body) {
      handlers.onError('Translation stream is unavailable.');
      return;
    }

    for await (const event of parseSseStream(response.body)) {
      if (event.event === 'delta') {
        const payload = parseSseJson<{text?: unknown}>(event.data);
        if (typeof payload?.text === 'string') {
          handlers.onText(payload.text);
        }
        continue;
      }

      if (event.event === 'done') {
        const payload = parseSseJson<{cacheHit?: unknown}>(event.data);
        handlers.onDone({cacheHit: payload?.cacheHit === true});
        continue;
      }

      if (event.event === 'error') {
        const payload = parseSseJson<{message?: unknown}>(event.data);
        handlers.onError(typeof payload?.message === 'string' ? payload.message : 'Translation failed.');
      }
    }
  }

  async scrapeMetadata(input: {sourceId: MetadataScrapeSourceId; bookFileIds: string[]}): Promise<MetadataScrapeJobPayload> {
    return apiRequest<MetadataScrapeJobPayload>('/api/metadata/scrape', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  }

  async getMetadataJob(jobId: string): Promise<MetadataScrapeJobPayload> {
    return apiRequest<MetadataScrapeJobPayload>(`/api/metadata/jobs/${jobId}`);
  }

  async getMetadataJobs(): Promise<MetadataScrapeJobsPayload> {
    return apiRequest<MetadataScrapeJobsPayload>('/api/metadata/jobs');
  }

  async searchMetadataCandidates(input: MetadataCandidateSearchRequest): Promise<MetadataCandidateSearchPayload> {
    return apiRequest<MetadataCandidateSearchPayload>('/api/metadata/candidates', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  }

  async applyMetadataCandidate(
    bookFileId: string,
    input: {candidate: MetadataScrapeCandidate; sourceId: MetadataScrapeSourceId},
  ): Promise<MetadataBookItem> {
    return apiRequest<MetadataBookItem>(`/api/metadata/books/${bookFileId}/apply-candidate`, {
      body: JSON.stringify(input),
      method: 'POST',
    });
  }

  async updateMetadataBook(bookFileId: string, input: UpdateBookMetadataRequest): Promise<MetadataBookItem> {
    return apiRequest<MetadataBookItem>(`/api/metadata/books/${bookFileId}`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async updateReadingProgress(bookId: string, input: UpdateReadingProgressRequest): Promise<ReadingProgress> {
    return apiRequest<ReadingProgress>(`/api/books/${bookId}/progress`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async updateReaderSelectionMenuSettings(input: ReaderSelectionMenuSettings): Promise<ReaderSelectionMenuSettings> {
    return apiRequest<ReaderSelectionMenuSettings>('/api/settings/reader-selection-menu', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  }

  async deleteShelf(shelfId: string): Promise<void> {
    await apiRequest(`/api/shelves/${shelfId}`, {
      method: 'DELETE',
    });

    this.clearShelfCollectionDetailCache();
  }

  peekShelfCollectionDetail(shelfId: string, collectionId: string) {
    return this.shelfCollectionDetailCache.get(toShelfCollectionCacheKey(shelfId, collectionId)) ?? null;
  }

  private clearShelfCollectionDetailCache() {
    this.shelfCollectionDetailCache.clear();
  }
}

export const libraryGateway: LibraryGateway = new ApiLibraryGateway();

function toShelfCollectionCacheKey(shelfId: string, collectionId: string) {
  return `${shelfId}::${collectionId}`;
}

function toCoverBatchQuery(options: {count?: number; excludedCovers?: string[]} | undefined) {
  if (options?.count === undefined && !options?.excludedCovers?.length) {
    return '';
  }

  const searchParams = new URLSearchParams();

  if (options?.count !== undefined) {
    searchParams.set('count', String(options.count));
  }

  for (const cover of options?.excludedCovers ?? []) {
    searchParams.append('excludeCover', cover);
  }

  return `?${searchParams.toString()}`;
}

function toAuthenticatedReaderBookPayload(payload: ReaderBookPayload): ReaderBookPayload {
  return {
    ...payload,
    chapterParagraphs: payload.chapterParagraphs.map(toAuthenticatedReaderResourceHtml),
  };
}

function toAuthenticatedReaderBookChaptersPayload(payload: ReaderBookChaptersPayload): ReaderBookChaptersPayload {
  return {
    ...payload,
    chapterContents: payload.chapterContents.map((chapterContent) => ({
      ...chapterContent,
      chapterParagraphs: chapterContent.chapterParagraphs.map(toAuthenticatedReaderResourceHtml),
    })),
  };
}

async function* parseSseStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const {done, value} = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, {stream: true});
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      yield parseSseEvent(part);
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    yield parseSseEvent(buffer);
  }
}

function parseSseEvent(rawEvent: string) {
  const event = {data: '', event: 'message'};

  for (const line of rawEvent.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event.event = line.slice('event:'.length).trim();
      continue;
    }

    if (line.startsWith('data:')) {
      event.data += `${line.slice('data:'.length).trimStart()}\n`;
    }
  }

  event.data = event.data.replace(/\n$/, '');
  return event;
}

function parseSseJson<T>(data: string): T | null {
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}
