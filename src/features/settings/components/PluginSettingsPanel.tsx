import {useState} from 'react';

import {AnimatePresence, motion} from 'motion/react';
import {ListChecks, Puzzle, Settings, X} from 'lucide-react';

import type {PluginDescriptor} from '@/features/library/models/types';
import {usePluginSettingsViewModel} from '@/features/settings/hooks/usePluginSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {PluginTrackingPanel} from './PluginTrackingPanel';
import {InlineNotice, SectionTitle, SettingsToggleRow} from './SettingsPrimitives';

interface PluginSettingsPanelProps {
  onCatalogRefresh: () => Promise<void>;
}

export function PluginSettingsPanel({onCatalogRefresh}: PluginSettingsPanelProps) {
  const viewModel = usePluginSettingsViewModel();
  const [trackingPlugin, setTrackingPlugin] = useState<PluginDescriptor | null>(null);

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
              <div className="flex shrink-0 flex-wrap justify-end gap-2">
                {plugin.capabilities.includes('subscription-tracking') ? (
                  <button
                    className={themeClasses.controlButtonCompact}
                    disabled={!plugin.enabled}
                    onClick={() => setTrackingPlugin(plugin)}
                    type="button"
                  >
                    <ListChecks className="h-4 w-4" />
                    {messages.settings.pluginsForm.openTracking}
                  </button>
                ) : null}
                {plugin.config ? (
                  <button
                    className={themeClasses.controlButtonCompact}
                    onClick={() => {
                      void viewModel.openPluginConfig(plugin);
                    }}
                    type="button"
                  >
                    <Settings className="h-4 w-4" />
                    {messages.settings.pluginsForm.configure}
                  </button>
                ) : null}
              </div>
            </div>

            <SettingsToggleRow
              description={plugin.locked ? messages.settings.pluginsForm.lockedDescription : plugin.description}
              disabled={plugin.locked || viewModel.isLoading || viewModel.isSaving}
              enabled={plugin.enabled}
              onChange={(enabled) => viewModel.togglePlugin(plugin, enabled)}
              title={messages.settings.pluginsForm.enabled}
            />
            {plugin.config ? (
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
        {viewModel.configuringPlugin?.config ? (
          <motion.div
            animate={{opacity: 1}}
            className={themeClasses.dialogBackdrop}
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={viewModel.closePluginConfig}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className={themeClasses.dialogPanel}
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-fg-primary">{viewModel.configuringPlugin.config.title}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={viewModel.closePluginConfig}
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
                  void viewModel.savePluginConfig();
                }}
              >
                {viewModel.configuringPlugin.config.fields.map((field) => (
                  <div key={field.id}>
                    <PluginConfigField
	                      inputType={field.inputType}
	                      label={field.label}
	                      onChange={(value) => viewModel.setPluginConfigDraft((current) => ({
	                        ...current,
	                        [field.id]: value,
	                      }))}
                      placeholder={viewModel.pluginConfigPlaceholders[field.id] ?? ''}
	                      value={viewModel.pluginConfigDraft[field.id] ?? ''}
	                    />
                  </div>
                ))}

                <div className="mt-10 flex justify-end gap-3">
                  <button
                    className={themeClasses.dialogActionSecondary}
                    disabled={viewModel.isSavingPluginConfig}
                    onClick={viewModel.closePluginConfig}
                    type="button"
                  >
                    {messages.common.cancel}
                  </button>
                  <button
                    className={themeClasses.dialogActionPrimary}
                    disabled={viewModel.isLoadingPluginConfig || viewModel.isSavingPluginConfig}
	                    type="submit"
	                  >
                    {viewModel.isSavingPluginConfig || viewModel.isLoadingPluginConfig
	                      ? messages.settings.pluginsForm.saving
	                      : messages.common.save}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {trackingPlugin ? (
          <PluginTrackingPanel
            onCatalogRefresh={onCatalogRefresh}
            onClose={() => setTrackingPlugin(null)}
            plugin={trackingPlugin}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function PluginConfigField({
  inputType,
  label,
  onChange,
  placeholder,
  value,
}: {
  inputType: 'password' | 'text';
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <input
	        className={themeClasses.formInput}
	        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
	        type={inputType}
	        value={value}
	      />
    </div>
  );
}
