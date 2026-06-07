import {Bell, BookOpen, Database, FileSearch, Library, Menu, Palette, Plug, User} from 'lucide-react';
import type {ComponentType} from 'react';

import {messages} from '@/i18n';

export type SettingsTabId =
  | 'theme'
  | 'user'
  | 'reading'
  | 'menu'
  | 'reader-cache'
  | 'plugins'
  | 'metadata'
  | 'notifications'
  | 'shelves';

export interface SettingsTab {
  id: SettingsTabId;
  label: string;
  icon: ComponentType<{className?: string}>;
}

export const settingsTabs: SettingsTab[] = [
  {id: 'theme', label: messages.settings.theme, icon: Palette},
  {id: 'user', label: messages.settings.user, icon: User},
  {id: 'reading', label: messages.settings.reading, icon: BookOpen},
  {id: 'menu', label: messages.settings.menu, icon: Menu},
  {id: 'reader-cache', label: messages.settings.readerCacheTab, icon: Database},
  {id: 'plugins', label: messages.settings.plugins, icon: Plug},
  {id: 'metadata', label: messages.settings.metadata, icon: FileSearch},
  {id: 'notifications', label: messages.settings.notifications, icon: Bell},
  {id: 'shelves', label: messages.settings.shelves, icon: Library},
];

export function isSettingsTabId(value: string | null): value is SettingsTabId {
  return value === 'theme' ||
    value === 'user' ||
    value === 'reading' ||
    value === 'menu' ||
    value === 'reader-cache' ||
    value === 'plugins' ||
    value === 'metadata' ||
    value === 'notifications' ||
    value === 'shelves';
}
