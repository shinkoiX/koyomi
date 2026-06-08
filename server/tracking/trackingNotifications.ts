import {createNotificationRecord} from '../notificationService.js';
import type {SubscriptionTrackingPlugin, TrackingNotificationInput} from '../plugins/pluginContracts.js';
import type {TrackingSubscriptionRecord} from '../types.js';

export function notifyTrackingAutoRegistered(
  plugin: SubscriptionTrackingPlugin,
  subscription: TrackingSubscriptionRecord,
) {
  createPluginTrackingNotification(plugin, {
    kind: 'auto-registered',
    subscription,
  });
}

export function notifyTrackingUpdateCompleted(input: {
  downloadedEpisodeCount: number;
  jobId: string;
  outputPath: string;
  plugin: SubscriptionTrackingPlugin;
  subscription: TrackingSubscriptionRecord;
}) {
  createPluginTrackingNotification(input.plugin, {
    downloadedEpisodeCount: input.downloadedEpisodeCount,
    jobId: input.jobId,
    kind: 'update-completed',
    outputPath: input.outputPath,
    subscription: input.subscription,
  });
}

export function notifyTrackingDownloadCompleted(input: {
  jobId: string;
  outputPath: string;
  plugin: SubscriptionTrackingPlugin;
  subscription: TrackingSubscriptionRecord;
}) {
  createPluginTrackingNotification(input.plugin, {
    jobId: input.jobId,
    kind: 'download-completed',
    outputPath: input.outputPath,
    subscription: input.subscription,
  });
}

export function notifyTrackingDownloadFailed(input: {
  error: string;
  jobId: string;
  plugin: SubscriptionTrackingPlugin;
  subscription: TrackingSubscriptionRecord;
}) {
  createPluginTrackingNotification(input.plugin, {
    error: input.error,
    jobId: input.jobId,
    kind: 'download-failed',
    subscription: input.subscription,
  });
}

export function notifyTrackingUpdateCheckFailed(input: {
  error: string;
  failureCount: number;
  plugin: SubscriptionTrackingPlugin;
  subscription: TrackingSubscriptionRecord;
}) {
  createPluginTrackingNotification(input.plugin, {
    error: input.error,
    failureCount: input.failureCount,
    kind: 'check-failed',
    subscription: input.subscription,
  });
}

function createPluginTrackingNotification(
  plugin: SubscriptionTrackingPlugin,
  input: TrackingNotificationInput,
) {
  const descriptor = plugin.formatNotification?.(input);

  if (!descriptor) {
    return;
  }

  createNotificationRecord({
    ...descriptor,
    type: 'tracking-update',
  });
}
