import {Lock, Unlock} from 'lucide-react';
import type {ReactNode} from 'react';

import {
  readerAppearanceRanges,
  type ReaderAppearanceSettings,
  type ReaderPageTurnMargins,
} from '@/features/reader/config/appearanceSettings';
import {messages} from '@/i18n';

import {SectionLabel} from './SettingsPrimitives';

interface ReadingMarginSettingsSectionProps {
  disabled: boolean;
  onUpdateSettings: (values: Partial<ReaderAppearanceSettings>) => void;
  settings: ReaderAppearanceSettings;
}

export function ReadingMarginSettingsSection({
  disabled,
  onUpdateSettings,
  settings,
}: ReadingMarginSettingsSectionProps) {
  function updateHorizontalScrollMargin(key: 'left' | 'right', value: number) {
    const margins = {
      ...settings.horizontalScrollMargins,
      [key]: value,
    };

    if (settings.horizontalScrollMargins.locked) {
      margins.left = value;
      margins.right = value;
    }

    onUpdateSettings({horizontalScrollMargins: margins});
  }

  function toggleHorizontalScrollLock() {
    const nextLocked = !settings.horizontalScrollMargins.locked;
    onUpdateSettings({
      horizontalScrollMargins: {
        ...settings.horizontalScrollMargins,
        locked: nextLocked,
        right: nextLocked ? settings.horizontalScrollMargins.left : settings.horizontalScrollMargins.right,
      },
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

    onUpdateSettings({verticalScrollMargins: margins});
  }

  function toggleVerticalScrollLock() {
    const nextLocked = !settings.verticalScrollMargins.locked;
    onUpdateSettings({
      verticalScrollMargins: {
        ...settings.verticalScrollMargins,
        bottom: nextLocked ? settings.verticalScrollMargins.top : settings.verticalScrollMargins.bottom,
        locked: nextLocked,
      },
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

    onUpdateSettings({[settingKey]: margins});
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

    onUpdateSettings({[settingKey]: margins});
  }

  function togglePageTurnHorizontalLock(settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins') {
    const currentMargins = settings[settingKey];
    const nextLocked = !currentMargins.horizontalLocked;
    onUpdateSettings({
      [settingKey]: {
        ...currentMargins,
        horizontalLocked: nextLocked,
        right: nextLocked ? currentMargins.left : currentMargins.right,
      },
    });
  }

  function togglePageTurnVerticalLock(settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins') {
    const currentMargins = settings[settingKey];
    const nextLocked = !currentMargins.verticalLocked;
    onUpdateSettings({
      [settingKey]: {
        ...currentMargins,
        bottom: nextLocked ? currentMargins.top : currentMargins.bottom,
        verticalLocked: nextLocked,
      },
    });
  }

  return (
    <div className="space-y-6">
      <MarginGroup
        lockButtons={(
          <MarginLockButton
            disabled={disabled}
            isLocked={settings.horizontalScrollMargins.locked}
            lockedTitle={messages.reader.unlockHorizontalMargins}
            onClick={toggleHorizontalScrollLock}
            unlockedTitle={messages.reader.lockHorizontalMargins}
          />
        )}
        title={messages.settings.readingForm.horizontalScrollMargins}
      >
        <MarginRangeSetting
          disabled={disabled}
          label={messages.reader.marginLeft}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updateHorizontalScrollMargin('left', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={settings.horizontalScrollMargins.left}
        />
        <MarginRangeSetting
          disabled={disabled}
          label={messages.reader.marginRight}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updateHorizontalScrollMargin('right', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={settings.horizontalScrollMargins.right}
        />
      </MarginGroup>

      <MarginGroup
        lockButtons={(
          <MarginLockButton
            disabled={disabled}
            isLocked={settings.verticalScrollMargins.locked}
            lockedTitle={messages.reader.unlockVerticalMargins}
            onClick={toggleVerticalScrollLock}
            unlockedTitle={messages.reader.lockVerticalMargins}
          />
        )}
        title={messages.settings.readingForm.verticalScrollMargins}
      >
        <MarginRangeSetting
          disabled={disabled}
          label={messages.reader.marginTop}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updateVerticalScrollMargin('top', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={settings.verticalScrollMargins.top}
        />
        <MarginRangeSetting
          disabled={disabled}
          label={messages.reader.marginBottom}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updateVerticalScrollMargin('bottom', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={settings.verticalScrollMargins.bottom}
        />
      </MarginGroup>

      {renderPageTurnMarginGroup(
        'horizontalPageTurnMargins',
        messages.settings.readingForm.horizontalPageTurnMargins,
        settings.horizontalPageTurnMargins,
        'horizontal',
      )}
      {renderPageTurnMarginGroup(
        'verticalPageTurnMargins',
        messages.settings.readingForm.verticalPageTurnMargins,
        settings.verticalPageTurnMargins,
        'vertical',
      )}
    </div>
  );

  function renderPageTurnMarginGroup(
    settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins',
    title: string,
    margins: ReaderPageTurnMargins,
    primaryAxis: 'horizontal' | 'vertical',
  ) {
    const horizontalControls = renderPageTurnHorizontalControls(settingKey, margins);
    const verticalControls = renderPageTurnVerticalControls(settingKey, margins);

    return (
      <MarginGroup
        lockButtons={(
          <>
            <MarginLockButton
              disabled={disabled}
              isLocked={margins.horizontalLocked}
              lockedTitle={messages.reader.unlockHorizontalMargins}
              onClick={() => togglePageTurnHorizontalLock(settingKey)}
              unlockedTitle={messages.reader.lockHorizontalMargins}
            />
            <MarginLockButton
              disabled={disabled}
              isLocked={margins.verticalLocked}
              lockedTitle={messages.reader.unlockVerticalMargins}
              onClick={() => togglePageTurnVerticalLock(settingKey)}
              unlockedTitle={messages.reader.lockVerticalMargins}
            />
          </>
        )}
        title={title}
      >
        {primaryAxis === 'vertical' ? verticalControls : horizontalControls}
        {primaryAxis === 'vertical' ? horizontalControls : verticalControls}
      </MarginGroup>
    );
  }

  function renderPageTurnHorizontalControls(
    settingKey: 'horizontalPageTurnMargins' | 'verticalPageTurnMargins',
    margins: ReaderPageTurnMargins,
  ) {
    return (
      <>
        <MarginRangeSetting
          disabled={disabled}
          label={messages.reader.marginLeft}
          max={readerAppearanceRanges.horizontalMargin.max}
          min={readerAppearanceRanges.horizontalMargin.min}
          onChange={(value) => updatePageTurnHorizontalMargin(settingKey, 'left', value)}
          step={readerAppearanceRanges.horizontalMargin.step}
          value={margins.left}
        />
        <MarginRangeSetting
          disabled={disabled}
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
        <MarginRangeSetting
          disabled={disabled}
          label={messages.reader.marginTop}
          max={readerAppearanceRanges.verticalMargin.max}
          min={readerAppearanceRanges.verticalMargin.min}
          onChange={(value) => updatePageTurnVerticalMargin(settingKey, 'top', value)}
          step={readerAppearanceRanges.verticalMargin.step}
          value={margins.top}
        />
        <MarginRangeSetting
          disabled={disabled}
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

function MarginGroup({
  children,
  lockButtons,
  title,
}: {
  children: ReactNode;
  lockButtons: ReactNode;
  title: string;
}) {
  return (
    <div className="space-y-4 rounded-lg border border-border-subtle p-4">
      <div className="flex items-center justify-between gap-4">
        <SectionLabel>{title}</SectionLabel>
        <div className="flex items-center gap-2">{lockButtons}</div>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function MarginLockButton({
  disabled,
  isLocked,
  lockedTitle,
  onClick,
  unlockedTitle,
}: {
  disabled: boolean;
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
      disabled={disabled}
      onClick={onClick}
      title={isLocked ? lockedTitle : unlockedTitle}
      type="button"
    >
      {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
    </button>
  );
}

function MarginRangeSetting({
  disabled,
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  disabled: boolean;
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
    <div className="flex items-center justify-between gap-4">
      <SectionLabel>{label}</SectionLabel>
      <div className="flex items-center gap-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-fg-secondary transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || value <= min}
          onClick={() => onChange(previousValue)}
          type="button"
        >
          -
        </button>
        <span className="w-12 text-center text-sm font-semibold text-fg-primary">{value}</span>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-fg-secondary transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || value >= max}
          onClick={() => onChange(nextValue)}
          type="button"
        >
          +
        </button>
      </div>
    </div>
  );
}

function getSteppedSettingValue(value: number, step: number, min: number, max: number, direction: -1 | 1) {
  const nextValue = Math.min(Math.max(value + step * direction, min), max);
  return Number(nextValue.toFixed(getDecimalPlaces(step)));
}

function getDecimalPlaces(value: number) {
  const [, decimalValue = ''] = String(value).split('.');
  return decimalValue.length;
}
