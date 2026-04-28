import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

export function ReadingSettingsPanel() {
  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.readingTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.readingDescription}</p>

      <div className="space-y-8">
        <div>
          <SectionLabel>{messages.settings.fontSize}</SectionLabel>
          <input
            className="mt-4 w-full accent-accent"
            defaultValue="18"
            max="24"
            min="12"
            type="range"
          />
        </div>

        <div>
          <SectionLabel>{messages.settings.defaultTheme}</SectionLabel>
          <div className="mt-4 flex gap-4">
            <div className="h-12 w-12 cursor-pointer rounded-full border border-border-subtle bg-surface-reader ring-2 ring-accent ring-offset-2" />
            <div className="h-12 w-12 cursor-pointer rounded-full border border-border-subtle bg-surface-reader-warm" />
            <div className="h-12 w-12 cursor-pointer rounded-full border border-fg-primary bg-surface-reader-dark" />
          </div>
        </div>
      </div>
    </div>
  );
}
