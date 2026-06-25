import {Lock, Unlock} from 'lucide-react';

import {
  readerAppearanceRanges,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
  type ReaderPageTurnMargins,
} from '@/features/reader/config/appearanceSettings';
import {
  getActiveReaderMarginGroupId,
  type ReaderMarginGroupId,
} from '@/features/reader/models/readerMargins';
import {messages} from '@/i18n';

interface ReaderMarginSettingsSectionProps {
  onUpdateSetting: <K extends ReaderAppearanceSettingKey>(key: K, value: ReaderAppearanceSettings[K]) => void;
  settings: ReaderAppearanceSettings;
}

export function ReaderMarginSettingsSection({
  onUpdateSetting,
  settings,
}: ReaderMarginSettingsSectionProps) {
  const activeGroupId = getActiveReaderMarginGroupId(settings);

  function updateHorizontalScrollMargin(key: 'left' | 'right', value: number) {
    const margins = {
      ...settings.horizontalScrollMargins,
      [key]: value,
    };

    if (settings.horizontalScrollMargins.locked) {
      margins.left = value;
      margins.right = value;
    }

    onUpdateSetting('horizontalScrollMargins', margins);
  }

  function toggleHorizontalScrollLock() {
    const nextLocked = !settings.horizontalScrollMargins.locked;
    onUpdateSetting('horizontalScrollMargins', {
      ...settings.horizontalScrollMargins,
      locked: nextLocked,
      right: nextLocked ? settings.horizontalScrollMargins.left : settings.horizontalScrollMargins.right,
    });
  }

  function updateVerticalScrollMargin(key: 'bottom' | 'top', value: number) {
    const margins = {
      ...settings.verticalScrollMargins,
      [key]: value,
    };

    if (settings.verticalScrollMargins.locked) {
      margins.bottom = value;
      margins.top = value;
    }

    onUpdateSetting('verticalScrollMargins', margins);
  }

  function toggleVerticalScrollLock() {
    const nextLocked = !settings.verticalScrollMargins.locked;
    onUpdateSetting('verticalScrollMargins', {
      ...settings.verticalScrollMargins,
      bottom: nextLocked ? settings.verticalScrollMargins.top : settings.verticalScrollMargins.bottom,
      locked: nextLocked,
    });
  }

  function updatePageTurnHorizontalMargin(
    settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins',
    key: 'left' | 'right',
    value: number,
  ) {
    const currentMargins = settings[settingKey];
    const margins = {
      ...currentMargins,
      [key]: value,
    };

    if (currentMargins.horizontalLocked) {
      margins.left = value;
      margins.right = value;
    }

    onUpdateSetting(settingKey, margins);
  }

  function updatePageTurnVerticalMargin(
    settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins',
    key: 'bottom' | 'top',
    value: number,
  ) {
    const currentMargins = settings[settingKey];
    const margins = {
      ...currentMargins,
      [key]: value,
    };

    if (currentMargins.verticalLocked) {
      margins.bottom = value;
      margins.top = value;
    }

    onUpdateSetting(settingKey, margins);
  }

  function togglePageTurnHorizontalLock(settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins') {
    const currentMargins = settings[settingKey];
    const nextLocked = !currentMargins.horizontalLocked;
    onUpdateSetting(settingKey, {
      ...currentMargins,
      horizontalLocked: nextLocked,
      right: nextLocked ? currentMargins.left : currentMargins.right,
    });
  }

  function togglePageTurnVerticalLock(settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins') {
    const currentMargins = settings[settingKey];
    const nextLocked = !currentMargins.verticalLocked;
    onUpdateSetting(settingKey, {
      ...currentMargins,
      bottom: nextLocked ? currentMargins.top : currentMargins.bottom,
      verticalLocked: nextLocked,
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
          {getReaderMarginGroupLabel(activeGroupId)}
        </h4>
        <div className="flex items-center gap-2">
          {renderLockButtons()}
        </div>
      </div>
      <div className="space-y-3">
        {renderMarginControls()}
      </div>
    </div>
  );

  function renderLockButtons() {
    if (activeGroupId === 'horizontalScroll') {
      return (
        <MarginLockButton
          isLocked={settings.horizontalScrollMargins.locked}
          lockedTitle={messages.reader.unlockHorizontalMargins}
          onClick={toggleHorizontalScrollLock}
          unlockedTitle={messages.reader.lockHorizontalMargins}
        />
      );
    }

    if (activeGroupId === 'verticalScroll') {
      return (
        <MarginLockButton
          isLocked={settings.verticalScrollMargins.locked}
          lockedTitle={messages.reader.unlockVerticalMargins}
          onClick={toggleVerticalScrollLock}
          unlockedTitle={messages.reader.lockVerticalMargins}
        />
      );
    }

    const settingKey = activeGroupId === 'verticalPageTurn' ? 'verticalPageTurnMargins' : 'horizontalPageTurnMargins';
    const margins = settings[settingKey];

    return (
      <>
        <MarginLockButton
          isLocked={margins.horizontalLocked}
          lockedTitle={messages.reader.unlockHorizontalMargins}
          onClick={() => togglePageTurnHorizontalLock(settingKey)}
          unlockedTitle={messages.reader.lockHorizontalMargins}
        />
        <MarginLockButton
          isLocked={margins.verticalLocked}
          lockedTitle={messages.reader.unlockVerticalMargins}
          onClick={() => togglePageTurnVerticalLock(settingKey)}
          unlockedTitle={messages.reader.lockVerticalMargins}
        />
      </>
    );
  }

  function renderMarginControls() {
    if (activeGroupId === 'horizontalScroll') {
      return renderHorizontalScrollControls();
    }

    if (activeGroupId === 'verticalScroll') {
      return renderVerticalScrollControls();
    }

    const settingKey = activeGroupId === 'verticalPageTurn' ? 'verticalPageTurnMargins' : 'horizontalPageTurnMargins';
    const margins = settings[settingKey];

    return activeGroupId === 'verticalPageTurn'
      ? (
        <>
          {renderPageTurnVerticalControls(settingKey, margins)}
          {renderPageTurnHorizontalControls(settingKey, margins)}
        </>
      )
      : (
        <>
          {renderPageTurnHorizontalControls(settingKey, margins)}
          {renderPageTurnVerticalControls(settingKey, margins)}
        </>
      );
  }

  function renderHorizontalScrollControls() {
    return (
      <>
        <SheetRangeSetting
          label={messages.reader.marginLeft}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updateHorizontalScrollMargin('left', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={settings.horizontalScrollMargins.left}
        />
        <SheetRangeSetting
          label={messages.reader.marginRight}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updateHorizontalScrollMargin('right', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={settings.horizontalScrollMargins.right}
        />
      </>
    );
  }

  function renderVerticalScrollControls() {
    return (
      <>
        <SheetRangeSetting
          label={messages.reader.marginTop}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updateVerticalScrollMargin('top', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={settings.verticalScrollMargins.top}
        />
        <SheetRangeSetting
          label={messages.reader.marginBottom}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updateVerticalScrollMargin('bottom', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={settings.verticalScrollMargins.bottom}
        />
      </>
    );
  }

  function renderPageTurnHorizontalControls(
    settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins',
    margins: ReaderPageTurnMargins,
  ) {
    return (
      <>
        <SheetRangeSetting
          label={messages.reader.marginLeft}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updatePageTurnHorizontalMargin(settingKey, 'left', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={margins.left}
        />
        <SheetRangeSetting
          label={messages.reader.marginRight}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updatePageTurnHorizontalMargin(settingKey, 'right', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={margins.right}
        />
      </>
    );
  }

  function renderPageTurnVerticalControls(
    settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins',
    margins: ReaderPageTurnMargins,
  ) {
    return (
      <>
        <SheetRangeSetting
          label={messages.reader.marginTop}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updatePageTurnVerticalMargin(settingKey, 'top', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={margins.top}
        />
        <SheetRangeSetting
          label={messages.reader.marginBottom}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updatePageTurnVerticalMargin(settingKey, 'bottom', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={margins.bottom}
        />
      </>
    );
  }
}

function SheetRangeSetting({
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  value: number;
}) {
  const previousValue = getSteppedSettingValue(value, step, min, max, -1);
  const nextValue = getSteppedSettingValue(value, step, min, max, 1);

  return (
    <div className="flex items-center gap-4 rounded-xl bg-surface-muted p-4">
      <span className="w-24 text-sm font-medium text-fg-secondary">{label}</span>
      <div className="ml-auto flex items-center gap-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={value <= min}
          onClick={() => onChange(previousValue)}
          type="button"
        >
          -
        </button>
        <span className="w-12 text-center text-xs font-bold text-fg-primary">{value}</span>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={value >= max}
          onClick={() => onChange(nextValue)}
          type="button"
        >
          +
        </button>
      </div>
    </div>
  );
}

function MarginLockButton({
  isLocked,
  lockedTitle,
  onClick,
  unlockedTitle,
}: {
  isLocked: boolean;
  lockedTitle: string;
  onClick: () => void;
  unlockedTitle: string;
}) {
  return (
    <button
      className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
        isLocked
          ? 'bg-accent-soft text-accent'
          : 'bg-surface-muted text-fg-secondary hover:text-accent'
      }`}
      onClick={onClick}
      title={isLocked ? lockedTitle : unlockedTitle}
      type="button"
    >
      {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
    </button>
  );
}

function getReaderMarginGroupLabel(groupId: ReaderMarginGroupId) {
  if (groupId === 'verticalScroll') {
    return messages.reader.verticalScrollMargins;
  }

  if (groupId === 'horizontalPageTurn') {
    return messages.reader.horizontalPageTurnMargins;
  }

  if (groupId === 'verticalPageTurn') {
    return messages.reader.verticalPageTurnMargins;
  }

  return messages.reader.horizontalScrollMargins;
}

function getSteppedSettingValue(value: number, step: number, min: number, max: number, direction: -1 | 1) {
  const nextValue = Math.min(Math.max(value + step * direction, min), max);
  return Number(nextValue.toFixed(getDecimalPlaces(step)));
}

function getDecimalPlaces(value: number) {
  const [, decimalValue = ''] = String(value).split('.');
  return decimalValue.length;
}
