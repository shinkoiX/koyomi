import {getBookById} from '../books/bookRepository.js';
import {
  listSubscriptionTrackingPlugins,
} from '../pluginRegistry.js';
import type {SubscriptionTrackingPlugin} from '../plugins/pluginContracts.js';
import {getPluginSettings} from '../settings/pluginSettingsRepository.js';
import {
  createTrackingDownloadJob,
  getActiveTrackingDownloadJobBySubscriptionId,
} from './trackingDownloadJobRepository.js';
import {runTrackingDownloadJob} from './trackingDownloadService.js';
import {getTrackingErrorMessage} from './trackingErrors.js';
import {trackingLogger} from './trackingLogger.js';
import {notifyTrackingUpdateCheckFailed} from './trackingNotifications.js';
import {requireTrackingPlugin} from './trackingPluginAccess.js';
import {
  getTrackingSubscriptionById,
  listTrackingSubscriptionsByPluginId,
} from './trackingSubscriptionRepository.js';
import {
  getTrackingUpdateCheckBySubscriptionId,
  upsertTrackingUpdateCheck,
} from './trackingUpdateCheckRepository.js';

const updateCheckFailureNotificationThreshold = 3;
let trackingUpdateSchedulerTimer: NodeJS.Timeout | null = null;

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
    const errorMessage = getTrackingErrorMessage(error);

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
