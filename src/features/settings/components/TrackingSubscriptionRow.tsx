import {Download, Link, RotateCcw, Trash2} from 'lucide-react';

import type {TrackingDownloadJob, TrackingSubscription} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SettingsSwitch} from './SettingsPrimitives';

export function TrackingSubscriptionRow({
  downloadJob,
  onDelete,
  onDownload,
  onToggle,
  subscription,
}: {
  downloadJob?: TrackingDownloadJob;
  onDelete: () => void;
  onDownload: () => void;
  onToggle: (enabled: boolean) => void;
  subscription: TrackingSubscription;
}) {
  const isDownloading = downloadJob?.status === 'pending' || downloadJob?.status === 'running';
  const isRetryableInitialDownload = isInitialDownloadFailure(subscription, downloadJob);
  const DownloadActionIcon = isRetryableInitialDownload ? RotateCcw : Download;
  const downloadActionLabel = isRetryableInitialDownload
    ? messages.common.retry
    : messages.settings.trackingForm.download;

  return (
    <div className="rounded-lg border border-border-subtle bg-surface px-3 py-2.5">
      <div className="flex items-start gap-3">
        <TrackingSubscriptionToggle
          enabled={subscription.enabled}
          onToggle={onToggle}
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h4 className="truncate text-sm font-semibold text-fg-primary" title={subscription.title}>
                {subscription.title}
              </h4>
              <div className={`mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs ${themeClasses.textTertiary}`}>
                <span className="shrink-0">{subscription.shelfName}</span>
                <a
                  className={`inline-flex min-w-0 max-w-full items-center gap-1 ${themeClasses.accentLink}`}
                  href={subscription.externalUrl}
                  rel="noreferrer"
                  target="_blank"
                  title={subscription.externalUrl}
                >
                  <Link className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{subscription.externalUrl}</span>
                </a>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border-subtle text-fg-secondary transition-colors hover:border-fg-primary hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isDownloading}
                onClick={onDownload}
                title={downloadActionLabel}
                type="button"
              >
                <DownloadActionIcon className="h-4 w-4" />
              </button>
              <button
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border-subtle text-fg-secondary transition-colors hover:border-danger hover:text-danger disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isDownloading}
                onClick={onDelete}
                title={messages.settings.trackingForm.deleteAction}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${themeClasses.textTertiary}`}>
            <span>{messages.settings.trackingForm.lastChecked}: {formatTrackingDate(subscription.lastCheckedAt)}</span>
            <span>{messages.settings.trackingForm.lastUpdate}: {formatTrackingDate(getLastUpdateDate(subscription))}</span>
            {downloadJob ? (
              <span className={downloadJob.status === 'error' ? themeClasses.errorText : themeClasses.textSecondary}>
                {getDownloadJobStatusLabel(downloadJob)}
              </span>
            ) : null}
            {shouldShowUpdateStatus(subscription, downloadJob) ? (
              <span className={subscription.lastUpdateStatus === 'error' ? themeClasses.errorText : themeClasses.textTertiary}>
                {getUpdateStatusLabel(subscription)}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function TrackingSubscriptionToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <SettingsSwitch
      className="mt-0.5"
      enabled={enabled}
      label={messages.settings.pluginsForm.enabled}
      onToggle={onToggle}
    />
  );
}

function getDownloadJobStatusLabel(job: TrackingDownloadJob) {
  if (job.status === 'completed') {
    return messages.settings.trackingForm.downloadStatusCompleted;
  }

  if (job.status === 'error') {
    return `${messages.settings.trackingForm.downloadStatusError}: ${job.error}`;
  }

  return getRunningDownloadLabel(job);
}

function getRunningDownloadLabel(job: TrackingDownloadJob) {
  if (job.totalEpisodeCount > 0) {
    return `${messages.settings.trackingForm.downloadStatusRunning} ${job.downloadedEpisodeCount}/${job.totalEpisodeCount}`;
  }

  return messages.settings.trackingForm.downloadStatusRunning;
}

function getUpdateStatusLabel(subscription: TrackingSubscription) {
  if (subscription.lastUpdateStatus === 'checked') {
    return messages.settings.trackingForm.updateStatusChecked;
  }

  if (subscription.lastUpdateStatus === 'download-started') {
    return messages.settings.trackingForm.updateStatusDownloadStarted;
  }

  if (subscription.lastUpdateStatus === 'error') {
    return `${messages.settings.trackingForm.updateStatusError}: ${subscription.lastUpdateError}`;
  }

  if (subscription.lastUpdateStatus === 'update-found') {
    return messages.settings.trackingForm.updateStatusUpdateFound;
  }

  return messages.settings.trackingForm.updateStatusNever;
}

function shouldShowUpdateStatus(subscription: TrackingSubscription, downloadJob?: TrackingDownloadJob) {
  if (downloadJob) {
    return false;
  }

  return subscription.lastUpdateStatus !== 'checked' && subscription.lastUpdateStatus !== 'never';
}

function isInitialDownloadFailure(subscription: TrackingSubscription, downloadJob?: TrackingDownloadJob) {
  if (subscription.enabled || subscription.bookId) {
    return false;
  }

  return downloadJob?.status === 'error' || subscription.lastUpdateStatus === 'error';
}

function getLastUpdateDate(subscription: TrackingSubscription) {
  return subscription.localUpdatedAt || subscription.remoteUpdatedAt;
}

function formatTrackingDate(value: string) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    hour12: false,
    timeStyle: 'short',
  }).format(new Date(value));
}
