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
  deleteTrackingSubscriptionById,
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
  updateTrackingDownloadJobProgress,
} from './trackingDownloadJobRepository.js';
import {
  getTrackingUpdateCheckBySubscriptionId,
  upsertTrackingUpdateCheck,
} from './trackingUpdateCheckRepository.js';
import {
  notifyTrackingAutoRegistered,
  notifyTrackingDownloadCompleted,
  notifyTrackingDownloadFailed,
  notifyTrackingUpdateCheckFailed,
  notifyTrackingUpdateCompleted,
} from './trackingNotifications.js';

const trackingLogger = createLogger({component: 'trackingService'});
const updateCheckFailureNotificationThreshold = 3;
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

  const subscription = upsertTrackingSubscription({
    bookId: null,
    enabled: true,
    externalId: source.externalId,
    externalUrl: source.externalUrl,
    pluginId: plugin.id,
    shelfId: shelf.id,
    title: source.title,
  });

  trackingLogger.info(
    {
      externalId: subscription.externalId,
      pluginId: plugin.id,
      shelfId: shelf.id,
      subscriptionId: subscription.id,
    },
    'Created tracking subscription',
  );

  const job = createInitialTrackingDownloadJob(plugin, subscription);
  const updatedSubscription = getTrackingSubscriptionById(plugin.id, subscription.id);

  return updatedSubscription ?? {
    ...subscription,
    lastDownloadJobId: job?.id ?? subscription.lastDownloadJobId,
    lastUpdateStatus: job ? 'download-started' : subscription.lastUpdateStatus,
  };
}

export function updateTrackingSubscription(pluginId: string, subscriptionId: string, input: {enabled: boolean}) {
  const plugin = requireTrackingPlugin(pluginId);
  const subscription = updateTrackingSubscriptionEnabled(plugin.id, subscriptionId, input.enabled);

  trackingLogger.info(
    {
      enabled: input.enabled,
      pluginId: plugin.id,
      subscriptionId: subscription.id,
    },
    'Updated tracking subscription enabled state',
  );

  return plugin.updateEnabled({enabled: input.enabled, subscription});
}

export function deleteTrackingSubscription(pluginId: string, subscriptionId: string) {
  const plugin = requireTrackingPlugin(pluginId);

  deleteTrackingSubscriptionById(plugin.id, subscriptionId);
  trackingLogger.info(
    {
      pluginId: plugin.id,
      subscriptionId,
    },
    'Deleted tracking subscription',
  );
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

  const job = createInitialTrackingDownloadJob(plugin, subscription);

  if (!job) {
    throw new TrackingDownloadNotSupportedError();
  }

  return {job};
}

export function getTrackingSubscriptionDownloadJob(pluginId: string, jobId: string) {
  const plugin = requireTrackingPlugin(pluginId);
  const job = getTrackingDownloadJob(jobId);

  return job?.pluginId === plugin.id ? job : null;
}

function createInitialTrackingDownloadJob(
  plugin: SubscriptionTrackingPlugin,
  subscription: TrackingSubscriptionRecord,
) {
  if (!plugin.download || !plugin.getSettings) {
    return null;
  }

  const activeJob = getActiveTrackingDownloadJobBySubscriptionId(subscription.id);

  if (activeJob) {
    return activeJob;
  }

  const job = createTrackingDownloadJob({
    pluginId: plugin.id,
    subscriptionId: subscription.id,
  });
  const timestamp = new Date().toISOString();

  upsertTrackingUpdateCheck({
    lastCheckedAt: timestamp,
    lastDownloadJobId: job.id,
    localUpdatedAt: subscription.localUpdatedAt,
    pendingEpisodeCount: subscription.pendingEpisodeCount,
    remoteUpdatedAt: subscription.remoteUpdatedAt,
    status: 'download-started',
    subscriptionId: subscription.id,
  });

  trackingLogger.info(
    {
      jobId: job.id,
      pluginId: plugin.id,
      subscriptionId: subscription.id,
    },
    'Created initial tracking download job',
  );

  setTimeout(() => {
    void runTrackingDownloadJob(job.id, {incremental: false});
  }, 0);

  return job;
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

    subscriptions.push(createScannedSubscription(plugin.subscriptionTracking, input.book, input.shelf, source));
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
  const startedAt = process.hrtime.bigint();
  const pluginSettings = getPluginSettings();
  const plugins = listSubscriptionTrackingPlugins(pluginSettings)
    .map((plugin) => plugin.subscriptionTracking)
    .filter((plugin): plugin is SubscriptionTrackingPlugin => Boolean(
      plugin?.checkForUpdate && plugin.update && plugin.download && plugin.getSettings,
    ));
  const scanResult = {
    checkedCount: 0,
    disabledCount: 0,
    errorCount: 0,
    skippedActiveJobCount: 0,
    startedDownloadCount: 0,
    subscriptionCount: 0,
  };

  trackingLogger.info(
    {
      pluginCount: plugins.length,
    },
    'Started tracking update scan',
  );

  for (const plugin of plugins) {
    const subscriptions = listTrackingSubscriptionsByPluginId(plugin.id);

    scanResult.subscriptionCount += subscriptions.length;

    for (const subscription of subscriptions) {
      const status = await runTrackingSubscriptionUpdateCheck(plugin.id, subscription.id);

      if (status === 'checked') {
        scanResult.checkedCount += 1;
      } else if (status === 'disabled') {
        scanResult.disabledCount += 1;
      } else if (status === 'download-started') {
        scanResult.startedDownloadCount += 1;
      } else if (status === 'error') {
        scanResult.errorCount += 1;
      } else if (status === 'skipped-active-job') {
        scanResult.skippedActiveJobCount += 1;
      }
    }
  }

  trackingLogger.info(
    {
      ...scanResult,
      durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
      pluginCount: plugins.length,
    },
    'Finished tracking update scan',
  );
}

function createScannedSubscription(
  plugin: SubscriptionTrackingPlugin,
  book: BookRecord,
  shelf: ShelfRecord,
  source: TrackingSubscriptionSource,
) {
  const subscription = upsertTrackingSubscription({
    bookId: book.id,
    enabled: true,
    externalId: source.externalId,
    externalUrl: source.externalUrl,
    pluginId: plugin.id,
    shelfId: shelf.id,
    title: source.title || book.title,
  });

  if (subscription.createdAt === subscription.updatedAt) {
    trackingLogger.info(
      {
        bookId: book.id,
        externalId: source.externalId,
        pluginId: plugin.id,
        shelfId: shelf.id,
        subscriptionId: subscription.id,
      },
      'Registered scanned tracking subscription',
    );
    notifyTrackingAutoRegistered(plugin, subscription);
  }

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

  let pluginForFailure: SubscriptionTrackingPlugin | null = null;
  let subscriptionForFailure: TrackingSubscriptionRecord | null = null;

  try {
    const plugin = requireTrackingPlugin(job.pluginId);
    pluginForFailure = plugin;

    if (!plugin.download || !plugin.getSettings) {
      markTrackingDownloadJobError(jobId, 'Tracking plugin does not support downloads.');
      return;
    }

    const subscription = getTrackingSubscriptionById(job.pluginId, job.subscriptionId);

    if (!subscription) {
      markTrackingDownloadJobError(jobId, 'Tracking subscription not found.');
      return;
    }
    subscriptionForFailure = subscription;

    const shelf = getShelfById(subscription.shelfId);

    if (!shelf) {
      markTrackingDownloadJobError(jobId, 'Tracking shelf not found.');
      return;
    }

    markTrackingDownloadJobRunning(jobId);

    const book = subscription.bookId ? getBookById(subscription.bookId) : null;
    const settings = plugin.getSettings();
    const downloadedEpisodeCount = options.incremental ? subscription.pendingEpisodeCount : 0;
    const result = options.incremental && plugin.update
      ? await plugin.update({
          book,
          onProgress: (progress) => updateTrackingDownloadJobProgress(jobId, progress),
          settings,
          shelf,
          subscription,
        })
      : await plugin.download({
          onProgress: (progress) => updateTrackingDownloadJobProgress(jobId, progress),
          settings,
          shelf,
          subscription,
        });

    await scanShelf(shelf);
    markTrackingDownloadJobCompleted(jobId, result.outputPath);
    const completedSubscription = markTrackingDownloadUpdateCheckCompleted(job.pluginId, job.subscriptionId, jobId)
      ?? subscription;
    trackingLogger.info(
      {
        downloadedEpisodeCount,
        incremental: options.incremental,
        jobId,
        outputPath: result.outputPath,
        pluginId: job.pluginId,
        subscriptionId: job.subscriptionId,
      },
      'Tracking download job completed',
    );

    if (options.incremental && downloadedEpisodeCount > 0) {
      notifyTrackingUpdateCompleted({
        downloadedEpisodeCount,
        jobId,
        outputPath: result.outputPath,
        plugin,
        subscription: completedSubscription,
      });
    }

    if (!options.incremental) {
      notifyTrackingDownloadCompleted({
        jobId,
        outputPath: result.outputPath,
        plugin,
        subscription: completedSubscription,
      });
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
    const errorMessage = getErrorMessage(error);

    markTrackingDownloadJobError(jobId, errorMessage);

    if (pluginForFailure && subscriptionForFailure) {
      markTrackingDownloadUpdateCheckFailed({
        error: errorMessage,
        jobId,
        pluginId: job.pluginId,
        subscription: subscriptionForFailure,
      });
      notifyTrackingDownloadFailed({
        error: errorMessage,
        jobId,
        plugin: pluginForFailure,
        subscription: subscriptionForFailure,
      });
    }
  }
}

function markTrackingDownloadUpdateCheckCompleted(pluginId: string, subscriptionId: string, jobId: string) {
  const subscription = getTrackingSubscriptionById(pluginId, subscriptionId);
  const book = subscription?.bookId ? getBookById(subscription.bookId) : null;
  const timestamp = new Date().toISOString();

  if (!subscription) {
    return null;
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

  return getTrackingSubscriptionById(pluginId, subscriptionId);
}

function markTrackingDownloadUpdateCheckFailed(input: {
  error: string;
  jobId: string;
  pluginId: string;
  subscription: TrackingSubscriptionRecord;
}) {
  const timestamp = new Date().toISOString();

  if (!input.subscription.bookId) {
    updateTrackingSubscriptionEnabled(input.pluginId, input.subscription.id, false);
  }

  upsertTrackingUpdateCheck({
    error: input.error,
    lastCheckedAt: timestamp,
    lastDownloadJobId: input.jobId,
    localUpdatedAt: input.subscription.localUpdatedAt,
    pendingEpisodeCount: input.subscription.pendingEpisodeCount,
    remoteUpdatedAt: input.subscription.remoteUpdatedAt,
    status: 'error',
    subscriptionId: input.subscription.id,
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
    return 'disabled';
  }

  const subscription = getTrackingSubscriptionById(plugin.id, subscriptionId);

  if (!subscription?.enabled) {
    return 'disabled';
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
    return 'skipped-active-job';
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
    trackingLogger.info(
      {
        externalId: subscription.externalId,
        pendingEpisodeCount: check.pendingEpisodeCount,
        pluginId: plugin.id,
        remoteUpdatedAt: check.remoteUpdatedAt,
        shouldDownload: check.shouldDownload,
        subscriptionId: subscription.id,
      },
      'Checked tracking subscription update',
    );

    if (!check.shouldDownload) {
      return 'checked';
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
    trackingLogger.info(
      {
        jobId: job.id,
        pendingEpisodeCount: check.pendingEpisodeCount,
        pluginId: plugin.id,
        subscriptionId: subscription.id,
      },
      'Started tracking update download',
    );

    setTimeout(() => {
      void runTrackingDownloadJob(job.id, {incremental: true});
    }, 0);
    return 'download-started';
  } catch (error) {
    const updateCheck = getTrackingUpdateCheckBySubscriptionId(subscription.id);
    const failureCount = (updateCheck?.failureCount ?? 0) + 1;
    const errorMessage = getErrorMessage(error);

    upsertTrackingUpdateCheck({
      error: errorMessage,
      failureCount,
      lastCheckedAt,
      localUpdatedAt: book?.serialUpdatedAt ?? '',
      pendingEpisodeCount: 0,
      remoteUpdatedAt: '',
      status: 'error',
      subscriptionId: subscription.id,
    });
    if (failureCount === updateCheckFailureNotificationThreshold) {
      notifyTrackingUpdateCheckFailed({
        error: errorMessage,
        failureCount,
        plugin,
        subscription,
      });
    }
    trackingLogger.warn(
      {
        err: error,
        failureCount,
        pluginId: plugin.id,
        subscriptionId: subscription.id,
      },
      'Tracking update check failed',
    );
    return 'error';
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
