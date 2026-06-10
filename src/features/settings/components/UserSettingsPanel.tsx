import {LogOut, User} from 'lucide-react';

import type {AuthSession} from '@/features/auth/models/authSession';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {FormField, SectionTitle} from './SettingsPrimitives';

interface UserSettingsPanelProps {
  authSession: AuthSession;
  onSignOut: () => void;
}

export function UserSettingsPanel({authSession, onSignOut}: UserSettingsPanelProps) {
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
          {messages.settings.changeAvatar}
        </button>
      </div>

      <div className="space-y-6">
        <FormField label={messages.settings.displayName} type="text" value={authSession.displayName} />
        <FormField label={messages.settings.email} type="email" value="" />
      </div>

      <div className="border-t border-border-subtle pt-6">
        <button
          className={themeClasses.dialogActionDanger}
          onClick={onSignOut}
          type="button"
        >
          <LogOut className="h-4 w-4" />
          {messages.settings.signOut}
        </button>
      </div>
    </div>
  );
}
