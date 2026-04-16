import {messages} from '@/i18n';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

export function ThemeSettingsPanel() {
  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.themeTitle}</SectionTitle>

      <div className="space-y-4">
        <SectionLabel>{messages.settings.appearance}</SectionLabel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {messages.settings.themeOptions.map((option, index) => (
            <button
              key={option}
              className={`rounded-xl border-2 p-4 text-sm font-medium transition-all ${
                index === 0
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border-subtle text-fg-secondary hover:border-fg-tertiary'
              }`}
              type="button"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
