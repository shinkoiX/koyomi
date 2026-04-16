import {BookOpen, Library, Palette, User} from 'lucide-react';
import type {ComponentType} from 'react';

import {messages} from '@/i18n';

export type SettingsTabId = 'theme' | 'user' | 'reading' | 'shelves';

export interface SettingsTab {
  id: SettingsTabId;
  label: string;
  icon: ComponentType<{className?: string}>;
}

export const settingsTabs: SettingsTab[] = [
  {id: 'theme', label: messages.settings.theme, icon: Palette},
  {id: 'user', label: messages.settings.user, icon: User},
  {id: 'reading', label: messages.settings.reading, icon: BookOpen},
  {id: 'shelves', label: messages.settings.shelves, icon: Library},
];

export function isSettingsTabId(value: string | null): value is SettingsTabId {
  return value === 'theme' || value === 'user' || value === 'reading' || value === 'shelves';
}
