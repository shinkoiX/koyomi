import {getBookById} from '../books/bookRepository.js';
import {broadcastCatalogChanged} from '../catalog/catalogEvents.js';
import {getShelfById} from '../library/shelfRepository.js';
import type {SubscriptionTrackingPlugin} from '../plugins/pluginContracts.js';
import {scanShelf} from '../scanning/shelfScanner.js';
import type {TrackingSubscriptionRecord} from '../types.js';
import {
  createTrackingDownloadJob,
  getActiveTrackingDownloadJobBySubscriptionId,
  getTrackingDownloadJob,
  markTrackingDownloadJobCompleted,
  markTrackingDownloadJobError,
  markTrackingDownloadJobRunning,
  updateTrackingDownloadJobProgress,
} from './trackingDownloadJobRepository.js';
import {getTrackingErrorMessage} from './trackingErrors.js';
import {trackingLogger} from './trackingLogger.js';
import {
  notifyTrackingDownloadCompleted,
  notifyTrackingDownloadFailed,
  notifyTrackingUpdateCompleted,
} from './trackingNotifications.js';
import {requireTrackingPlugin} from './trackingPluginAccess.js';
import {reconcileTrackedBookReadingState} from './trackingReadingStateService.js';
import {
  getTrackingSubscriptionById,
  updateTrackingSubscriptionEnabled,
} from './trackingSubscriptionRepository.js';
import {upsertTrackingUpdateCheck} from './trackingUpdateCheckRepository.js';

export function createInitialTrackingDownloadJob(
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

export async function runTrackingDownloadJob(jobId: string, options: {incremental: boolean}) {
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

    if (
      options.incremental &&
      completedSubscription.bookId &&
      reconcileTrackedBookReadingState(completedSubscription.bookId)
    ) {
      broadcastCatalogChanged({shelfId: completedSubscription.shelfId});
    }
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
    const errorMessage = getTrackingErrorMessage(error);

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
