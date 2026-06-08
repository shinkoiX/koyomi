import {getBookById} from '../books/bookRepository.js';
import {getShelfById, listShelves} from '../library/shelfRepository.js';
import {createLogger} from '../logger.js';
import {
  getEnabledSubscriptionTrackingPlugin,
  listSubscriptionTrackingPlugins,
} from '../pluginRegistry.js';
import {scanShelf} from '../scanning/shelfScanner.js';
import type {SubscriptionTrackingPlugin, TrackingSubscriptionSource} from '../plugins/pluginContracts.js';
import {getPluginSettings} from '../settings/pluginSettingsRepository.js';
import type {
  BookRecord,
  CreateTrackingSubscriptionInput,
  ShelfRecord,
  TrackingSettingsRecord,
  TrackingSubscriptionRecord,
  TrackingSubscriptionsPayload,
} from '../types.js';
import {
  TrackingSubscriptionNotFoundError,
  getTrackingSubscriptionById,
  listTrackingSubscriptionsByPluginId,
  updateTrackingSubscriptionEnabled,
  upsertTrackingSubscription,
} from './trackingSubscriptionRepository.js';
import {
  getActiveTrackingDownloadJobBySubscriptionId,
  createTrackingDownloadJob,
  getTrackingDownloadJob,
  markTrackingDownloadJobCompleted,
  markTrackingDownloadJobError,
  markTrackingDownloadJobRunning,
} from './trackingDownloadJobRepository.js';
import {upsertTrackingUpdateCheck} from './trackingUpdateCheckRepository.js';

const trackingLogger = createLogger({component: 'trackingService'});
let trackingUpdateSchedulerTimer: NodeJS.Timeout | null = null;

export class TrackingPluginNotFoundError extends Error {
  constructor() {
    super('Tracking plugin not found.');
    this.name = 'TrackingPluginNotFoundError';
  }
}

export class UnsupportedTrackingShelfError extends Error {
  constructor() {
    super('Tracking subscriptions require a web novel shelf.');
    this.name = 'UnsupportedTrackingShelfError';
  }
}

export class InvalidTrackingSubscriptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTrackingSubscriptionError';
  }
}

export class TrackingDownloadNotSupportedError extends Error {
  constructor() {
    super('Tracking plugin does not support downloads.');
    this.name = 'TrackingDownloadNotSupportedError';
  }
}

export function listTrackingSubscriptions(pluginId: string): TrackingSubscriptionsPayload {
  requireTrackingPlugin(pluginId);

  return {
    shelves: listShelves().filter((shelf) => shelf.bookType === 'NovelWeb'),
    subscriptions: listTrackingSubscriptionsByPluginId(pluginId),
  };
}

export function getTrackingSettings(pluginId: string): TrackingSettingsRecord {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.getSettings) {
    throw new TrackingDownloadNotSupportedError();
  }

  return plugin.getSettings();
}

export function updateTrackingSettings(pluginId: string, body: unknown): TrackingSettingsRecord {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.parseSettingsInput || !plugin.updateSettings) {
    throw new TrackingDownloadNotSupportedError();
  }

  const parsedInput = plugin.parseSettingsInput(body);

  if (parsedInput.success === false) {
    throw new InvalidTrackingSubscriptionError(parsedInput.error);
  }

  return plugin.updateSettings(parsedInput.data);
}

export async function createTrackingSubscription(pluginId: string, input: CreateTrackingSubscriptionInput) {
  const plugin = requireTrackingPlugin(pluginId);
  const shelf = requireWebNovelShelf(input.shelfId);
  const source = await plugin.add({shelf, url: input.url});

  return upsertTrackingSubscription({
    bookId: null,
    enabled: true,
    externalId: source.externalId,
    externalUrl: source.externalUrl,
    pluginId: plugin.id,
    shelfId: shelf.id,
    title: source.title,
  });
}

export function updateTrackingSubscription(pluginId: string, subscriptionId: string, input: {enabled: boolean}) {
  const plugin = requireTrackingPlugin(pluginId);
  const subscription = updateTrackingSubscriptionEnabled(plugin.id, subscriptionId, input.enabled);

  return plugin.updateEnabled({enabled: input.enabled, subscription});
}

export function createTrackingSubscriptionDownloadJob(pluginId: string, subscriptionId: string) {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.download || !plugin.getSettings) {
    throw new TrackingDownloadNotSupportedError();
  }

  const subscription = getTrackingSubscriptionById(plugin.id, subscriptionId);

  if (!subscription) {
    throw new TrackingSubscriptionNotFoundError();
  }

  const job = createTrackingDownloadJob({
    pluginId: plugin.id,
    subscriptionId,
  });

  setTimeout(() => {
    void runTrackingDownloadJob(job.id, {incremental: false});
  }, 0);

  return {job};
}

export function getTrackingSubscriptionDownloadJob(pluginId: string, jobId: string) {
  const plugin = requireTrackingPlugin(pluginId);
  const job = getTrackingDownloadJob(jobId);

  return job?.pluginId === plugin.id ? job : null;
}

export function registerTrackingSubscriptionsForScannedBook(input: {
  book: BookRecord;
  shelf: ShelfRecord;
}) {
  if (input.shelf.bookType !== 'NovelWeb' || !input.book.serialUrl) {
    return [];
  }

  const settings = getPluginSettings();
  const plugins = listSubscriptionTrackingPlugins(settings);
  const subscriptions: TrackingSubscriptionRecord[] = [];

  for (const plugin of plugins) {
    if (!plugin.subscriptionTracking) {
      continue;
    }

    const source = plugin.subscriptionTracking.resolveTarget({
      book: input.book,
      shelf: input.shelf,
      title: input.book.title,
      url: input.book.serialUrl,
    });

    if (!source) {
      continue;
    }

    subscriptions.push(createScannedSubscription(plugin.subscriptionTracking.id, input.book, input.shelf, source));
  }

  return subscriptions;
}

export function startTrackingUpdateScheduler() {
  if (trackingUpdateSchedulerTimer) {
    return;
  }

  const scheduleNextRun = () => {
    const intervalMs = resolveNextTrackingUpdateIntervalMs();

    trackingUpdateSchedulerTimer = setTimeout(() => {
      void runTrackingUpdateScan()
        .catch((error) => {
          trackingLogger.error({err: error}, 'Tracking update scan failed');
        })
        .finally(scheduleNextRun);
    }, intervalMs);
  };

  trackingUpdateSchedulerTimer = setTimeout(() => {
    void runTrackingUpdateScan()
      .catch((error) => {
        trackingLogger.error({err: error}, 'Tracking update scan failed');
      })
      .finally(scheduleNextRun);
  }, 10_000);
}

export function stopTrackingUpdateScheduler() {
  if (!trackingUpdateSchedulerTimer) {
    return;
  }

  clearTimeout(trackingUpdateSchedulerTimer);
  trackingUpdateSchedulerTimer = null;
}

export async function runTrackingUpdateScan() {
  const pluginSettings = getPluginSettings();
  const plugins = listSubscriptionTrackingPlugins(pluginSettings)
    .map((plugin) => plugin.subscriptionTracking)
    .filter((plugin): plugin is SubscriptionTrackingPlugin => Boolean(
      plugin?.checkForUpdate && plugin.update && plugin.download && plugin.getSettings,
    ));

  for (const plugin of plugins) {
    const subscriptions = listTrackingSubscriptionsByPluginId(plugin.id).filter((subscription) => subscription.enabled);

    for (const subscription of subscriptions) {
      await runTrackingSubscriptionUpdateCheck(plugin.id, subscription.id);
    }
  }
}

function createScannedSubscription(
  pluginId: string,
  book: BookRecord,
  shelf: ShelfRecord,
  source: TrackingSubscriptionSource,
) {
  const subscription = upsertTrackingSubscription({
    bookId: book.id,
    enabled: true,
    externalId: source.externalId,
    externalUrl: source.externalUrl,
    pluginId,
    shelfId: shelf.id,
    title: source.title || book.title,
  });

  trackingLogger.info(
    {
      bookId: book.id,
      externalId: source.externalId,
      pluginId,
      shelfId: shelf.id,
    },
    'Registered scanned tracking subscription',
  );

  return subscription;
}

function requireTrackingPlugin(pluginId: string) {
  const plugin = getEnabledSubscriptionTrackingPlugin(pluginId, getPluginSettings());

  if (!plugin) {
    throw new TrackingPluginNotFoundError();
  }

  return plugin;
}

function requireWebNovelShelf(shelfId: string) {
  const shelf = getShelfById(shelfId);

  if (!shelf) {
    throw new UnsupportedTrackingShelfError();
  }

  if (shelf.bookType !== 'NovelWeb') {
    throw new UnsupportedTrackingShelfError();
  }

  return shelf;
}

export {TrackingSubscriptionNotFoundError};

async function runTrackingDownloadJob(jobId: string, options: {incremental: boolean}) {
  const job = getTrackingDownloadJob(jobId);

  if (!job) {
    return;
  }

  try {
    const plugin = requireTrackingPlugin(job.pluginId);

    if (!plugin.download || !plugin.getSettings) {
      markTrackingDownloadJobError(jobId, 'Tracking plugin does not support downloads.');
      return;
    }

    const subscription = getTrackingSubscriptionById(job.pluginId, job.subscriptionId);

    if (!subscription) {
      markTrackingDownloadJobError(jobId, 'Tracking subscription not found.');
      return;
    }

    const shelf = getShelfById(subscription.shelfId);

    if (!shelf) {
      markTrackingDownloadJobError(jobId, 'Tracking shelf not found.');
      return;
    }

    markTrackingDownloadJobRunning(jobId);

    const book = subscription.bookId ? getBookById(subscription.bookId) : null;
    const settings = plugin.getSettings();
    const result = options.incremental && plugin.update
      ? await plugin.update({
          book,
          settings,
          shelf,
          subscription,
        })
      : await plugin.download({
          settings,
          shelf,
          subscription,
        });

    await scanShelf(shelf);
    markTrackingDownloadJobCompleted(jobId, result.outputPath);

    if (options.incremental) {
      markIncrementalUpdateCheckCompleted(job.pluginId, job.subscriptionId, jobId);
    }
  } catch (error) {
    trackingLogger.error(
      {
        err: error,
        jobId,
        pluginId: job.pluginId,
        subscriptionId: job.subscriptionId,
      },
      'Tracking download job failed',
    );
    markTrackingDownloadJobError(jobId, getErrorMessage(error));
  }
}

function markIncrementalUpdateCheckCompleted(pluginId: string, subscriptionId: string, jobId: string) {
  const subscription = getTrackingSubscriptionById(pluginId, subscriptionId);
  const book = subscription?.bookId ? getBookById(subscription.bookId) : null;
  const timestamp = new Date().toISOString();

  if (!subscription) {
    return;
  }

  upsertTrackingUpdateCheck({
    lastCheckedAt: timestamp,
    lastDownloadJobId: jobId,
    localUpdatedAt: book?.serialUpdatedAt ?? '',
    pendingEpisodeCount: 0,
    remoteUpdatedAt: subscription.remoteUpdatedAt,
    status: 'checked',
    subscriptionId,
  });
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Tracking download failed.';
}

async function runTrackingSubscriptionUpdateCheck(pluginId: string, subscriptionId: string) {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.checkForUpdate || !plugin.update || !plugin.getSettings) {
    return;
  }

  const subscription = getTrackingSubscriptionById(plugin.id, subscriptionId);

  if (!subscription?.enabled) {
    return;
  }

  const activeJob = getActiveTrackingDownloadJobBySubscriptionId(subscription.id);
  const book = subscription.bookId ? getBookById(subscription.bookId) : null;
  const lastCheckedAt = new Date().toISOString();

  if (activeJob) {
    upsertTrackingUpdateCheck({
      lastCheckedAt,
      lastDownloadJobId: activeJob.id,
      localUpdatedAt: book?.serialUpdatedAt ?? '',
      pendingEpisodeCount: subscription.pendingEpisodeCount,
      remoteUpdatedAt: subscription.remoteUpdatedAt,
      status: 'download-started',
      subscriptionId: subscription.id,
    });
    return;
  }

  try {
    const check = await plugin.checkForUpdate({book, subscription});

    upsertTrackingUpdateCheck({
      lastCheckedAt,
      localUpdatedAt: check.localUpdatedAt,
      pendingEpisodeCount: check.pendingEpisodeCount,
      remoteUpdatedAt: check.remoteUpdatedAt,
      status: check.shouldDownload ? 'update-found' : 'checked',
      subscriptionId: subscription.id,
    });

    if (!check.shouldDownload) {
      return;
    }

    const job = createTrackingDownloadJob({
      pluginId: plugin.id,
      subscriptionId: subscription.id,
    });

    upsertTrackingUpdateCheck({
      lastCheckedAt,
      lastDownloadJobId: job.id,
      localUpdatedAt: check.localUpdatedAt,
      pendingEpisodeCount: check.pendingEpisodeCount,
      remoteUpdatedAt: check.remoteUpdatedAt,
      status: 'download-started',
      subscriptionId: subscription.id,
    });

    setTimeout(() => {
      void runTrackingDownloadJob(job.id, {incremental: true});
    }, 0);
  } catch (error) {
    upsertTrackingUpdateCheck({
      error: getErrorMessage(error),
      lastCheckedAt,
      localUpdatedAt: book?.serialUpdatedAt ?? '',
      pendingEpisodeCount: 0,
      remoteUpdatedAt: '',
      status: 'error',
      subscriptionId: subscription.id,
    });
    trackingLogger.warn(
      {
        err: error,
        pluginId: plugin.id,
        subscriptionId: subscription.id,
      },
      'Tracking update check failed',
    );
  }
}

function resolveNextTrackingUpdateIntervalMs() {
  const settings = getPluginSettings();
  const intervals = listSubscriptionTrackingPlugins(settings)
    .map((plugin) => plugin.subscriptionTracking?.getSettings?.().updateIntervalMinutes)
    .filter((interval): interval is number => typeof interval === 'number' && Number.isInteger(interval) && interval > 0);

  const shortestIntervalMinutes = intervals.length > 0 ? Math.min(...intervals) : 60;

  return Math.max(60_000, shortestIntervalMinutes * 60_000);
}
