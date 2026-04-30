import {AnimatePresence, motion} from 'motion/react';
import {Puzzle, Settings, X} from 'lucide-react';

import {usePluginSettingsViewModel} from '@/features/settings/hooks/usePluginSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice, SectionTitle, SettingsToggleRow} from './SettingsPrimitives';

export function PluginSettingsPanel() {
  const viewModel = usePluginSettingsViewModel();

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.pluginsTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.pluginsDescription}</p>

      {viewModel.errorMessage ? <InlineNotice>{viewModel.errorMessage}</InlineNotice> : null}

      <div className="space-y-4">
        {viewModel.isLoading ? (
          <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.pluginsForm.loading}</p>
        ) : null}

        {!viewModel.isLoading && viewModel.plugins.length === 0 ? (
          <InlineNotice tone="muted">{messages.settings.pluginsForm.empty}</InlineNotice>
        ) : null}

        {viewModel.plugins.map((plugin) => (
          <div
            key={plugin.id}
            className="rounded-2xl border border-border-subtle bg-surface px-4 py-4"
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-fg-secondary">
                  <Puzzle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-fg-primary">{plugin.name}</h3>
                  <p className={`mt-1 text-xs uppercase ${themeClasses.textTertiary}`}>
                    {plugin.builtIn ? messages.settings.pluginsForm.builtIn : plugin.category}
                    {plugin.locked ? ` / ${messages.settings.pluginsForm.required}` : ''}
                  </p>
                </div>
              </div>
              {plugin.id === 'rakuten-books' ? (
                <button
                  className={themeClasses.controlButtonCompact}
                  onClick={viewModel.openRakutenConfig}
                  type="button"
                >
                  <Settings className="h-4 w-4" />
                  {messages.settings.pluginsForm.configure}
                </button>
              ) : null}
            </div>

            <SettingsToggleRow
              description={plugin.locked ? messages.settings.pluginsForm.lockedDescription : plugin.description}
              disabled={plugin.locked || viewModel.isLoading || viewModel.isSaving}
              enabled={plugin.enabled}
              onChange={(enabled) => viewModel.togglePlugin(plugin, enabled)}
              title={messages.settings.pluginsForm.enabled}
            />
            {plugin.id === 'rakuten-books' ? (
              <p className={`mt-3 text-xs ${plugin.configured ? 'text-success' : themeClasses.textSecondary}`}>
                {plugin.configured
                  ? messages.settings.pluginsForm.configured
                  : messages.settings.pluginsForm.notConfigured}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <AnimatePresence>
        {viewModel.isRakutenConfigOpen ? (
          <motion.div
            animate={{opacity: 1}}
            className={themeClasses.dialogBackdrop}
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={viewModel.closeRakutenConfig}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className={themeClasses.dialogPanel}
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.pluginsForm.rakutenConfigTitle}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={viewModel.closeRakutenConfig}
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
                  void viewModel.saveRakutenConfig();
                }}
              >
                <PluginConfigField
                  label={messages.settings.pluginsForm.applicationId}
                  onChange={(value) => viewModel.setRakutenConfigDraft((current) => ({
                    ...current,
                    applicationId: value,
                  }))}
                  value={viewModel.rakutenConfigDraft.applicationId}
                />
                <PluginConfigField
                  label={messages.settings.pluginsForm.accessKey}
                  onChange={(value) => viewModel.setRakutenConfigDraft((current) => ({
                    ...current,
                    accessKey: value,
                  }))}
                  value={viewModel.rakutenConfigDraft.accessKey}
                />

                <div className="mt-10 flex justify-end gap-3">
                  <button
                    className={themeClasses.dialogActionSecondary}
                    disabled={viewModel.isSavingRakutenConfig}
                    onClick={viewModel.closeRakutenConfig}
                    type="button"
                  >
                    {messages.common.cancel}
                  </button>
                  <button
                    className={themeClasses.dialogActionPrimary}
                    disabled={viewModel.isSavingRakutenConfig}
                    type="submit"
                  >
                    {viewModel.isSavingRakutenConfig
                      ? messages.settings.pluginsForm.saving
                      : messages.common.save}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function PluginConfigField({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <input
        className={themeClasses.formInput}
        onChange={(event) => onChange(event.target.value)}
        type="password"
        value={value}
      />
    </div>
  );
}
