import {AnimatePresence, motion} from 'motion/react';
import {Plus, Settings, X} from 'lucide-react';

import type {PluginDescriptor} from '@/features/library/models/types';
import {useTrackingSubscriptionsViewModel} from '@/features/settings/hooks/useTrackingSubscriptionsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';
import {TrackingAddSubscriptionDialog} from './TrackingAddSubscriptionDialog';
import {TrackingSettingsDialog} from './TrackingSettingsDialog';
import {TrackingSubscriptionRow} from './TrackingSubscriptionRow';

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
          <TrackingAddSubscriptionDialog
            draftShelfId={viewModel.draftShelfId}
            draftUrl={viewModel.draftUrl}
            isSaving={viewModel.isSaving}
            onClose={viewModel.closeAddDialog}
            onDraftShelfIdChange={viewModel.setDraftShelfId}
            onDraftUrlChange={viewModel.setDraftUrl}
            onSubmit={() => {
              void viewModel.addSubscription();
            }}
            plugin={plugin}
            shelves={viewModel.shelves}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {viewModel.isSettingsDialogOpen ? (
          <TrackingSettingsDialog
            isSaving={viewModel.isSaving}
            onClose={viewModel.closeSettingsDialog}
            onDownloadConcurrencyChange={(value) => viewModel.setSettingsDraft((current) => ({
              ...current,
              downloadConcurrency: value,
            }))}
            onDownloadIntervalMsChange={(value) => viewModel.setSettingsDraft((current) => ({
              ...current,
              downloadIntervalMs: value,
            }))}
            onSubmit={() => {
              void viewModel.saveSettings();
            }}
            onUpdateIntervalMinutesChange={(value) => viewModel.setSettingsDraft((current) => ({
              ...current,
              updateIntervalMinutes: value,
            }))}
            settingsDraft={viewModel.settingsDraft}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
