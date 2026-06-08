import {AnimatePresence, motion} from 'motion/react';
import {Download, Link, Plus, RotateCcw, Settings, Trash2, X} from 'lucide-react';

import type {PluginDescriptor, TrackingDownloadJob, TrackingSubscription} from '@/features/library/models/types';
import {useTrackingSubscriptionsViewModel} from '@/features/settings/hooks/useTrackingSubscriptionsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

export function PluginTrackingPanel({
  onCatalogRefresh,
  onClose,
  plugin,
}: {
  onCatalogRefresh: () => Promise<void>;
  onClose: () => void;
  plugin: PluginDescriptor;
}) {
  const viewModel = useTrackingSubscriptionsViewModel({onCatalogRefresh, plugin});

  return (
    <>
      <motion.div
        animate={{opacity: 1}}
        className={themeClasses.dialogBackdrop}
        exit={{opacity: 0}}
        initial={{opacity: 0}}
        onClick={onClose}
      >
        <motion.div
          animate={{opacity: 1, scale: 1, y: 0}}
          className="max-h-[calc(100vh-2rem)] w-full max-w-3xl overflow-y-auto rounded-3xl bg-surface p-8 shadow-2xl"
          exit={{opacity: 0, scale: 0.95, y: 20}}
          initial={{opacity: 0, scale: 0.95, y: 20}}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="truncate text-2xl font-bold text-fg-primary">{plugin.name}</h3>
              <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>{messages.settings.trackingForm.title}</p>
            </div>
            <button
              className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
              onClick={onClose}
              title={messages.common.close}
              type="button"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2">
            {viewModel.errorMessage ? <InlineNotice>{viewModel.errorMessage}</InlineNotice> : null}

            {viewModel.isLoading ? (
              <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.trackingForm.loading}</p>
            ) : null}

            {!viewModel.isLoading && viewModel.subscriptions.length === 0 ? (
              <InlineNotice tone="muted">{messages.settings.trackingForm.empty}</InlineNotice>
            ) : null}

            {viewModel.subscriptions.map((subscription) => (
              <div key={subscription.id}>
                <TrackingSubscriptionRow
                  downloadJob={viewModel.downloadJobsBySubscriptionId[subscription.id]}
                  onDownload={() => {
                    void viewModel.startDownload(subscription);
                  }}
                  onDelete={() => {
                    void viewModel.deleteSubscription(subscription);
                  }}
                  onToggle={(enabled) => {
                    void viewModel.toggleSubscription(subscription, enabled);
                  }}
                  subscription={subscription}
                />
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap justify-end gap-3">
            <button
              className={themeClasses.controlButtonCompact}
              disabled={viewModel.isLoading}
              onClick={viewModel.openSettingsDialog}
              type="button"
            >
              <Settings className="h-4 w-4" />
              {messages.settings.trackingForm.settingsAction}
            </button>
            <button
              className={themeClasses.controlButtonPrimaryCompact}
              disabled={viewModel.isLoading || viewModel.shelves.length === 0}
              onClick={viewModel.openAddDialog}
              type="button"
            >
              <Plus className="h-4 w-4" />
              {messages.settings.trackingForm.addAction}
            </button>
          </div>

          {!viewModel.isLoading && viewModel.shelves.length === 0 ? (
            <p className={`mt-3 text-right text-sm ${themeClasses.textSecondary}`}>
              {messages.settings.trackingForm.noShelves}
            </p>
          ) : null}
        </motion.div>
      </motion.div>

      <AnimatePresence>
        {viewModel.isAddDialogOpen ? (
          <motion.div
            animate={{opacity: 1}}
            className={themeClasses.dialogBackdropStrong}
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={viewModel.closeAddDialog}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className={themeClasses.dialogPanel}
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.trackingForm.addTitle}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={viewModel.closeAddDialog}
                  title={messages.common.close}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                className="space-y-6"
                onSubmit={(event) => {
                  event.preventDefault();
                  void viewModel.addSubscription();
                }}
              >
                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">
                    {plugin.trackingUrlLabel ?? messages.settings.trackingForm.url}
                  </label>
                  <input
                    className={themeClasses.formInput}
                    onChange={(event) => viewModel.setDraftUrl(event.target.value)}
                    placeholder={plugin.trackingUrlPlaceholder ?? messages.settings.trackingForm.urlPlaceholder}
                    type="url"
                    value={viewModel.draftUrl}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">
                    {messages.settings.trackingForm.shelf}
                  </label>
                  <select
                    className={themeClasses.formInput}
                    onChange={(event) => viewModel.setDraftShelfId(event.target.value)}
                    value={viewModel.draftShelfId}
                  >
                    {viewModel.shelves.map((shelf) => (
                      <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
                    ))}
                  </select>
                </div>

                <div className="mt-10 flex justify-end gap-3">
                  <button
                    className={themeClasses.dialogActionSecondary}
                    disabled={viewModel.isSaving}
                    onClick={viewModel.closeAddDialog}
                    type="button"
                  >
                    {messages.common.cancel}
                  </button>
                  <button
                    className={themeClasses.dialogActionPrimary}
                    disabled={viewModel.isSaving || !viewModel.draftUrl.trim() || !viewModel.draftShelfId}
                    type="submit"
                  >
                    {viewModel.isSaving ? messages.settings.trackingForm.saving : messages.common.add}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {viewModel.isSettingsDialogOpen ? (
          <motion.div
            animate={{opacity: 1}}
            className={themeClasses.dialogBackdropStrong}
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={viewModel.closeSettingsDialog}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className={themeClasses.dialogPanel}
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.trackingForm.settingsTitle}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={viewModel.closeSettingsDialog}
                  title={messages.common.close}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                className="space-y-6"
                onSubmit={(event) => {
                  event.preventDefault();
                  void viewModel.saveSettings();
                }}
              >
                <TrackingNumberField
                  label={messages.settings.trackingForm.updateIntervalMinutes}
                  min={1}
                  onChange={(value) => viewModel.setSettingsDraft((current) => ({
                    ...current,
                    updateIntervalMinutes: value,
                  }))}
                  value={viewModel.settingsDraft.updateIntervalMinutes}
                />
                <TrackingNumberField
                  label={messages.settings.trackingForm.downloadIntervalMs}
                  min={0}
                  onChange={(value) => viewModel.setSettingsDraft((current) => ({
                    ...current,
                    downloadIntervalMs: value,
                  }))}
                  value={viewModel.settingsDraft.downloadIntervalMs}
                />
                <TrackingNumberField
                  label={messages.settings.trackingForm.downloadConcurrency}
                  min={1}
                  onChange={(value) => viewModel.setSettingsDraft((current) => ({
                    ...current,
                    downloadConcurrency: value,
                  }))}
                  value={viewModel.settingsDraft.downloadConcurrency}
                />

                <div className="mt-10 flex justify-end gap-3">
                  <button
                    className={themeClasses.dialogActionSecondary}
                    disabled={viewModel.isSaving}
                    onClick={viewModel.closeSettingsDialog}
                    type="button"
                  >
                    {messages.common.cancel}
                  </button>
                  <button
                    className={themeClasses.dialogActionPrimary}
                    disabled={viewModel.isSaving}
                    type="submit"
                  >
                    {viewModel.isSaving ? messages.settings.trackingForm.saving : messages.common.save}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function TrackingSubscriptionRow({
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
    <button
      aria-label={messages.settings.pluginsForm.enabled}
      aria-pressed={enabled}
      className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full shadow-inner transition-colors ${
        enabled ? 'bg-accent' : 'bg-surface-muted'
      }`}
      onClick={() => onToggle(!enabled)}
      title={messages.settings.pluginsForm.enabled}
      type="button"
    >
      <span
        className={`absolute top-1 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${
          enabled ? 'right-1' : 'left-1'
        }`}
      />
    </button>
  );
}

function TrackingNumberField({
  label,
  min,
  onChange,
  value,
}: {
  label: string;
  min: number;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <input
        className={themeClasses.formInput}
        min={min}
        onChange={(event) => onChange(Number.parseInt(event.target.value, 10))}
        type="number"
        value={value}
      />
    </div>
  );
}

function getDownloadJobStatusLabel(job: TrackingDownloadJob) {
  if (job.status === 'completed') {
    return messages.settings.trackingForm.downloadStatusCompleted;
  }

  if (job.status === 'error') {
    return `${messages.settings.trackingForm.downloadStatusError}: ${job.error}`;
  }

  if (job.status === 'running') {
    return getRunningDownloadLabel(job);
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
    timeStyle: 'short',
  }).format(new Date(value));
}
