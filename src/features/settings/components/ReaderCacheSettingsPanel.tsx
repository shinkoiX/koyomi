import {useReaderCacheSettingsViewModel} from '@/features/settings/hooks/useReaderCacheSettingsViewModel';
import {readerCacheSettingDefinitions} from '@/features/settings/models/readerCacheSettings';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

export function ReaderCacheSettingsPanel() {
  const viewModel = useReaderCacheSettingsViewModel();

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.readerCacheTitle}</SectionTitle>

      <div className="space-y-6">
        {readerCacheSettingDefinitions.map((definition) => {
          const error = viewModel.errors[definition.key];

          return (
            <div key={definition.key}>
              <SectionLabel>{definition.label}</SectionLabel>
              <input
                className="mt-2 w-full border-b border-fg-tertiary/30 bg-transparent px-1 py-3 text-base text-fg-primary outline-none transition-colors focus:border-accent"
                onChange={(event) => {
                  viewModel.updateDraftValue(definition.key, event.target.value);
                }}
                disabled={viewModel.isLoading}
                spellCheck={false}
                type="text"
                value={viewModel.draft[definition.key]}
              />
              {error ? <p className={`mt-2 text-sm ${themeClasses.errorText}`}>{error}</p> : null}
            </div>
          );
        })}
      </div>

      {viewModel.errorMessage ? <p className={`text-sm ${themeClasses.errorText}`}>{viewModel.errorMessage}</p> : null}

      <div>
        <button
          className={themeClasses.controlButton}
          disabled={viewModel.isLoading || viewModel.isSaving}
          onClick={viewModel.resetToDefault}
          type="button"
        >
          {messages.common.default}
        </button>
      </div>
    </div>
  );
}
