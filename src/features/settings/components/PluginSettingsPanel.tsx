import {Puzzle} from 'lucide-react';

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
            </div>

            <SettingsToggleRow
              description={plugin.locked ? messages.settings.pluginsForm.lockedDescription : plugin.description}
              disabled={plugin.locked || viewModel.isLoading || viewModel.isSaving}
              enabled={plugin.enabled}
              onChange={(enabled) => viewModel.togglePlugin(plugin, enabled)}
              title={messages.settings.pluginsForm.enabled}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
