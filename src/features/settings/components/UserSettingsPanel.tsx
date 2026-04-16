import {User} from 'lucide-react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {FormField, SectionTitle} from './SettingsPrimitives';

export function UserSettingsPanel() {
  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.userTitle}</SectionTitle>

      <div className="mb-8 flex items-center gap-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-muted text-fg-tertiary">
          <User className="h-8 w-8" />
        </div>
        <button
          className={`rounded-full border border-border-subtle px-5 py-2 text-sm font-medium ${themeClasses.textSecondary} hover:bg-surface-muted`}
          type="button"
        >
          Change Avatar
        </button>
      </div>

      <div className="space-y-6">
        <FormField defaultValue="Reader" label={messages.settings.displayName} type="text" />
        <FormField defaultValue="reader@example.com" label={messages.settings.email} type="email" />
      </div>
    </div>
  );
}
