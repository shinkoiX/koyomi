import type {SettingsTabId} from '@/features/settings/models/settingsTabs';
import {settingsTabs} from '@/features/settings/models/settingsTabs';
import {messages} from '@/i18n';

export function SettingsSidebar({
  activeTab,
  compact = false,
  onSelectTab,
  unreadCount,
}: {
  activeTab: SettingsTabId;
  compact?: boolean;
  onSelectTab: (tab: SettingsTabId) => void;
  unreadCount: number;
}) {
  return (
    <aside className={`w-full shrink-0 ${compact ? 'md:w-56' : 'md:w-64'}`}>
      <h1 className="mb-6 px-4 text-2xl font-bold text-fg-primary">{messages.settings.title}</h1>
      <nav className="space-y-1">
        {settingsTabs.map(({id, icon: Icon, label}) => {
          const isActive = id === activeTab;

          return (
            <button
              key={id}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
              }`}
              onClick={() => onSelectTab(id)}
              type="button"
            >
              <Icon className="h-5 w-5" />
              {label}
              {id === 'notifications' && unreadCount > 0 ? (
                <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-surface">
                  {unreadCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
