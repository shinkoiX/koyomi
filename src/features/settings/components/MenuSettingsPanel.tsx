import {useReaderSelectionMenuSettingsViewModel} from '@/features/settings/hooks/useReaderSelectionMenuSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

export function MenuSettingsPanel() {
  const viewModel = useReaderSelectionMenuSettingsViewModel();

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.menuTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.menuDescription}</p>

      <div>
        <SectionLabel>{messages.settings.menuForm.chatgptPrompt}</SectionLabel>
        <textarea
          className="mt-2 min-h-28 w-full resize-y rounded-xl border border-border-subtle bg-surface px-4 py-3 text-base text-fg-primary outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent-soft disabled:opacity-60"
          disabled={viewModel.isLoading}
          onChange={(event) => {
            viewModel.updateChatGptPrompt(event.target.value);
          }}
          spellCheck={false}
          value={viewModel.chatGptPrompt}
        />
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
