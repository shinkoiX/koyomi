import type {
  MangaReaderAppearanceSettingKey,
  MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import type {
  MangaReaderAppearanceScopeResetItem,
  MangaReaderAppearanceScopeResetSummary,
} from '@/features/reader/hooks/useMangaReaderAppearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {messages} from '@/i18n';

export function formatMangaReaderAppearanceScopeResetConfirmation(
  summary: MangaReaderAppearanceScopeResetSummary,
) {
  const targetScopeLabel = getReaderAppearanceScopeLabel(summary.targetScope);

  return [
    messages.reader.scopeChangeConfirmTitle(targetScopeLabel),
    messages.reader.scopeChangeConfirmIntro(targetScopeLabel),
    '',
    ...summary.items.map(formatMangaReaderAppearanceScopeResetItem),
    '',
    messages.reader.scopeChangeConfirmAction(targetScopeLabel),
  ].join('\n');
}

export function shouldRestoreMangaPagePositionAfterAppearanceChange(
  currentSettings: MangaReaderAppearanceSettings,
  nextSettings: MangaReaderAppearanceSettings,
) {
  return currentSettings.pageScale !== nextSettings.pageScale ||
    currentSettings.readingMode !== nextSettings.readingMode;
}

function formatMangaReaderAppearanceScopeResetItem(item: MangaReaderAppearanceScopeResetItem) {
  const settingLabels = item.settingKeys.length > 0
    ? item.settingKeys.map(getMangaReaderAppearanceSettingLabel).join(', ')
    : messages.reader.scopeChangeNoDifferentSettings;

  return `${getReaderAppearanceResetScopeLabel(item.scope)}: ${settingLabels}`;
}

function getReaderAppearanceScopeLabel(scope: ReaderAppearanceScope) {
  if (scope === 'global') {
    return messages.reader.scopeGlobal;
  }

  if (scope === 'shelf') {
    return messages.reader.scopeCurrentShelf;
  }

  return messages.reader.scopeThisBook;
}

function getReaderAppearanceResetScopeLabel(scope: MangaReaderAppearanceScopeResetItem['scope']) {
  return scope === 'shelf'
    ? messages.reader.scopeCurrentShelf
    : messages.reader.scopeThisBook;
}

function getMangaReaderAppearanceSettingLabel(key: MangaReaderAppearanceSettingKey) {
  return messages.reader.mangaAppearanceSettingLabels[key];
}
