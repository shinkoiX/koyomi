import type {
  ReaderAppearanceSettingKey,
  ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import type {
  ReaderAppearanceScopeResetItem,
  ReaderAppearanceScopeResetSummary,
} from '@/features/reader/hooks/useReaderAppearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {
  restoreReaderProgress,
  type ReaderProgressMode,
} from '@/features/reader/models/readingProgress';
import {messages} from '@/i18n';

export interface PendingAppearanceRestoreProgress {
  chapterId: string;
  chapterProgress: number;
  paragraphIndex: number;
  paragraphOffsetPx: number;
}

export function formatReaderAppearanceScopeResetConfirmation(summary: ReaderAppearanceScopeResetSummary) {
  const targetScopeLabel = getReaderAppearanceScopeLabel(summary.targetScope);

  return [
    messages.reader.scopeChangeConfirmTitle(targetScopeLabel),
    messages.reader.scopeChangeConfirmIntro(targetScopeLabel),
    '',
    ...summary.items.map(formatReaderAppearanceScopeResetItem),
    '',
    messages.reader.scopeChangeConfirmAction(targetScopeLabel),
  ].join('\n');
}

export function shouldRestoreReaderPositionAfterAppearanceChange(
  currentSettings: ReaderAppearanceSettings,
  nextSettings: ReaderAppearanceSettings,
) {
  const currentMarginLayoutValues = getReaderMarginLayoutValues(currentSettings);
  const nextMarginLayoutValues = getReaderMarginLayoutValues(nextSettings);

  return currentSettings.readingDirection !== nextSettings.readingDirection ||
    currentSettings.readingMode !== nextSettings.readingMode ||
    currentSettings.fontFamily !== nextSettings.fontFamily ||
    currentSettings.fontSize !== nextSettings.fontSize ||
    currentSettings.letterSpacing !== nextSettings.letterSpacing ||
    currentSettings.lineHeight !== nextSettings.lineHeight ||
    currentSettings.paragraphSpacing !== nextSettings.paragraphSpacing ||
    JSON.stringify(currentMarginLayoutValues) !== JSON.stringify(nextMarginLayoutValues);
}

export function restoreAppearanceProgressAfterLayout(
  readerElement: HTMLDivElement,
  progress: PendingAppearanceRestoreProgress,
  progressMode: ReaderProgressMode,
  onComplete: () => void,
) {
  let isCancelled = false;

  const restore = () => {
    if (isCancelled) {
      return;
    }

    restoreReaderProgress(
      readerElement,
      {
        chapterProgress: progress.chapterProgress,
        paragraphIndex: progress.paragraphIndex,
        paragraphOffsetPx: progress.paragraphOffsetPx,
      },
      progressMode,
    );
    onComplete();
  };

  let timeoutId: number | null = null;
  const frameId = window.requestAnimationFrame(() => {
    timeoutId = window.setTimeout(restore, 50);
  });

  return () => {
    isCancelled = true;
    window.cancelAnimationFrame(frameId);

    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  };
}

function formatReaderAppearanceScopeResetItem(item: ReaderAppearanceScopeResetItem) {
  const settingLabels = item.settingKeys.length > 0
    ? item.settingKeys.map(getReaderAppearanceSettingLabel).join(', ')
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

function getReaderAppearanceResetScopeLabel(scope: ReaderAppearanceScopeResetItem['scope']) {
  return scope === 'shelf'
    ? messages.reader.scopeCurrentShelf
    : messages.reader.scopeThisBook;
}

function getReaderAppearanceSettingLabel(key: ReaderAppearanceSettingKey) {
  return messages.reader.appearanceSettingLabels[key];
}

function getReaderMarginLayoutValues(settings: ReaderAppearanceSettings) {
  return {
    horizontalPageTurnMargins: {
      bottom: settings.horizontalPageTurnMargins.bottom,
      left: settings.horizontalPageTurnMargins.left,
      right: settings.horizontalPageTurnMargins.right,
      top: settings.horizontalPageTurnMargins.top,
    },
    horizontalScrollMargins: {
      left: settings.horizontalScrollMargins.left,
      right: settings.horizontalScrollMargins.right,
    },
    verticalPageTurnMargins: {
      bottom: settings.verticalPageTurnMargins.bottom,
      left: settings.verticalPageTurnMargins.left,
      right: settings.verticalPageTurnMargins.right,
      top: settings.verticalPageTurnMargins.top,
    },
    verticalScrollMargins: {
      bottom: settings.verticalScrollMargins.bottom,
      top: settings.verticalScrollMargins.top,
    },
  };
}
