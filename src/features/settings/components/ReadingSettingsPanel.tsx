import {Lock, Unlock} from 'lucide-react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  getTextColorForBackground,
  readerAppearanceRanges,
  readerBackgroundThemes,
  readerColorThemes,
  readerFontFamilies,
  readerReadingDirections,
  readerReadingModes,
} from '@/features/reader/config/appearanceSettings';
import {useReadingSettingsViewModel} from '@/features/settings/hooks/useReadingSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

export function ReadingSettingsPanel() {
  const viewModel = useReadingSettingsViewModel();

  function updateHorizontalMargin(key: 'horizontalMarginLeft' | 'horizontalMarginRight', value: number) {
    if (viewModel.settings.horizontalMarginsLocked) {
      viewModel.updateSettings({
        horizontalMarginLeft: value,
        horizontalMarginRight: value,
      });
      return;
    }

    viewModel.updateSetting(key, value);
  }

  function toggleHorizontalMarginsLock() {
    const nextLocked = !viewModel.settings.horizontalMarginsLocked;

    viewModel.updateSettings({
      horizontalMarginRight: nextLocked
        ? viewModel.settings.horizontalMarginLeft
        : viewModel.settings.horizontalMarginRight,
      horizontalMarginsLocked: nextLocked,
    });
  }

  function updateVerticalMargin(key: 'verticalMarginTop' | 'verticalMarginBottom', value: number) {
    if (viewModel.settings.verticalMarginsLocked) {
      viewModel.updateSettings({
        verticalMarginBottom: value,
        verticalMarginTop: value,
      });
      return;
    }

    viewModel.updateSetting(key, value);
  }

  function toggleVerticalMarginsLock() {
    const nextLocked = !viewModel.settings.verticalMarginsLocked;

    viewModel.updateSettings({
      verticalMarginBottom: nextLocked
        ? viewModel.settings.verticalMarginTop
        : viewModel.settings.verticalMarginBottom,
      verticalMarginsLocked: nextLocked,
    });
  }

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.readingTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.readingDescription}</p>

      <div className="space-y-6">
        <RangeSetting
          disabled={viewModel.isLoading}
          label={messages.settings.fontSize}
          max={readerAppearanceRanges.fontSize.max}
          min={readerAppearanceRanges.fontSize.min}
          onChange={(value) => viewModel.updateSetting('fontSize', value)}
          step={readerAppearanceRanges.fontSize.step}
          value={viewModel.settings.fontSize}
        />

        <RangeSetting
          disabled={viewModel.isLoading}
          label={messages.settings.readingForm.lineHeight}
          max={readerAppearanceRanges.lineHeight.max}
          min={readerAppearanceRanges.lineHeight.min}
          onChange={(value) => viewModel.updateSetting('lineHeight', value)}
          step={readerAppearanceRanges.lineHeight.step}
          value={viewModel.settings.lineHeight}
        />

        <RangeSetting
          disabled={viewModel.isLoading}
          label={messages.settings.readingForm.paragraphSpacing}
          max={readerAppearanceRanges.paragraphSpacing.max}
          min={readerAppearanceRanges.paragraphSpacing.min}
          onChange={(value) => viewModel.updateSetting('paragraphSpacing', value)}
          step={readerAppearanceRanges.paragraphSpacing.step}
          value={viewModel.settings.paragraphSpacing}
        />

        <RangeSetting
          disabled={viewModel.isLoading}
          label={messages.settings.readingForm.letterSpacing}
          max={readerAppearanceRanges.letterSpacing.max}
          min={readerAppearanceRanges.letterSpacing.min}
          onChange={(value) => viewModel.updateSetting('letterSpacing', value)}
          step={readerAppearanceRanges.letterSpacing.step}
          value={viewModel.settings.letterSpacing}
        />

        <RangeSetting
          disabled={viewModel.isLoading}
          label={messages.settings.readingForm.contentWidth}
          max={readerAppearanceRanges.contentWidth.max}
          min={readerAppearanceRanges.contentWidth.min}
          onChange={(value) => viewModel.updateSetting('contentWidth', value)}
          step={readerAppearanceRanges.contentWidth.step}
          value={viewModel.settings.contentWidth}
        />

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <SectionLabel>{messages.settings.readingForm.horizontalMargins}</SectionLabel>
            <button
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                viewModel.settings.horizontalMarginsLocked
                  ? 'bg-accent-soft text-accent'
                  : 'bg-surface-muted text-fg-secondary hover:text-accent'
              }`}
              disabled={viewModel.isLoading}
              onClick={toggleHorizontalMarginsLock}
              title={viewModel.settings.horizontalMarginsLocked
                ? messages.reader.unlockHorizontalMargins
                : messages.reader.lockHorizontalMargins}
              type="button"
            >
              {viewModel.settings.horizontalMarginsLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            </button>
          </div>
          <RangeSetting
            disabled={viewModel.isLoading}
            label={messages.reader.marginLeft}
            max={readerAppearanceRanges.horizontalMargin.max}
            min={readerAppearanceRanges.horizontalMargin.min}
            onChange={(value) => updateHorizontalMargin('horizontalMarginLeft', value)}
            step={readerAppearanceRanges.horizontalMargin.step}
            value={viewModel.settings.horizontalMarginLeft}
          />
          <RangeSetting
            disabled={viewModel.isLoading}
            label={messages.reader.marginRight}
            max={readerAppearanceRanges.horizontalMargin.max}
            min={readerAppearanceRanges.horizontalMargin.min}
            onChange={(value) => updateHorizontalMargin('horizontalMarginRight', value)}
            step={readerAppearanceRanges.horizontalMargin.step}
            value={viewModel.settings.horizontalMarginRight}
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <SectionLabel>{messages.settings.readingForm.verticalMargins}</SectionLabel>
            <button
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                viewModel.settings.verticalMarginsLocked
                  ? 'bg-accent-soft text-accent'
                  : 'bg-surface-muted text-fg-secondary hover:text-accent'
              }`}
              disabled={viewModel.isLoading}
              onClick={toggleVerticalMarginsLock}
              title={viewModel.settings.verticalMarginsLocked
                ? messages.reader.unlockVerticalMargins
                : messages.reader.lockVerticalMargins}
              type="button"
            >
              {viewModel.settings.verticalMarginsLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            </button>
          </div>
          <RangeSetting
            disabled={viewModel.isLoading}
            label={messages.reader.marginTop}
            max={readerAppearanceRanges.verticalMargin.max}
            min={readerAppearanceRanges.verticalMargin.min}
            onChange={(value) => updateVerticalMargin('verticalMarginTop', value)}
            step={readerAppearanceRanges.verticalMargin.step}
            value={viewModel.settings.verticalMarginTop}
          />
          <RangeSetting
            disabled={viewModel.isLoading}
            label={messages.reader.marginBottom}
            max={readerAppearanceRanges.verticalMargin.max}
            min={readerAppearanceRanges.verticalMargin.min}
            onChange={(value) => updateVerticalMargin('verticalMarginBottom', value)}
            step={readerAppearanceRanges.verticalMargin.step}
            value={viewModel.settings.verticalMarginBottom}
          />
        </div>

        <div>
          <SectionLabel>{messages.settings.readingForm.fontFamily}</SectionLabel>
          <DropdownSelect
            buttonClassName="mt-3 px-4 py-2"
            className="w-48"
            disabled={viewModel.isLoading}
            onChange={(value) => viewModel.updateSetting('fontFamily', value as typeof viewModel.settings.fontFamily)}
            optionClassName="px-4 py-2 font-semibold"
            options={readerFontFamilies.map((fontFamily) => ({
              label: getFontFamilyLabel(fontFamily),
              value: fontFamily,
            }))}
            value={viewModel.settings.fontFamily}
            valueClassName="font-bold text-fg-primary"
          />
        </div>

        <div>
          <SectionLabel>{messages.settings.defaultTheme}</SectionLabel>
          <div className="mt-4 flex gap-4">
            {readerBackgroundThemes.map((backgroundColor) => (
              <button
                key={backgroundColor}
                className={`h-12 w-12 rounded-full border transition-shadow ${getBackgroundClassName(backgroundColor)} ${
                  viewModel.settings.backgroundColor === backgroundColor ? 'ring-2 ring-accent ring-offset-2' : ''
                }`}
                disabled={viewModel.isLoading}
                onClick={() => {
                  viewModel.updateSettings({
                    backgroundColor,
                    textColor: getTextColorForBackground(backgroundColor),
                  });
                }}
                type="button"
              />
            ))}
          </div>
        </div>

        <div>
          <SectionLabel>{messages.settings.readingForm.textColor}</SectionLabel>
          <div className="mt-4 flex gap-4">
            {readerColorThemes.map((textColor) => (
              <button
                key={textColor}
                className={`h-12 w-12 rounded-full transition-shadow ${getTextColorClassName(textColor)} ${
                  viewModel.settings.textColor === textColor ? 'ring-2 ring-accent ring-offset-2' : ''
                }`}
                disabled={viewModel.isLoading}
                onClick={() => viewModel.updateSetting('textColor', textColor)}
                type="button"
              />
            ))}
          </div>
        </div>

        <div>
          <SectionLabel>{messages.settings.readingForm.readingDirection}</SectionLabel>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {readerReadingDirections.map((readingDirection, index) => (
              <button
                key={readingDirection}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  viewModel.settings.readingDirection === readingDirection
                    ? 'bg-accent-soft text-accent ring-1 ring-accent'
                    : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                }`}
                disabled={viewModel.isLoading}
                onClick={() => viewModel.updateSettings({
                  readingDirection,
                  readingMode: readingDirection === 'vertical' && viewModel.settings.readingMode === 'pageTurn'
                    ? 'scroll'
                    : viewModel.settings.readingMode,
                })}
                type="button"
              >
                {messages.reader.readingDirectionOptions[index]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <SectionLabel>{messages.settings.readingForm.readingMode}</SectionLabel>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {readerReadingModes.map((readingMode, index) => (
              <button
                key={readingMode}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  viewModel.settings.readingMode === readingMode
                    ? 'bg-accent-soft text-accent ring-1 ring-accent'
                    : 'bg-surface-muted text-fg-secondary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40'
                }`}
                disabled={viewModel.isLoading || (viewModel.settings.readingDirection === 'vertical' && readingMode === 'pageTurn')}
                onClick={() => viewModel.updateSetting('readingMode', readingMode)}
                type="button"
              >
                {messages.reader.readingModeOptions[index]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewModel.errorMessage ? <p className={`text-sm ${themeClasses.errorText}`}>{viewModel.errorMessage}</p> : null}

      <div>
        <button
          className={themeClasses.controlButton}
          disabled={viewModel.isLoading || viewModel.isSaving}
          onClick={viewModel.resetToDefault}
          type="button"
        >
          {messages.common.default}
        </button>
      </div>
    </div>
  );
}

function RangeSetting({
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
    <div>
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

function getFontFamilyLabel(fontFamily: string) {
  if (fontFamily === 'sans') {
    return messages.reader.fontOptions[1] ?? fontFamily;
  }

  if (fontFamily === 'mono') {
    return messages.reader.fontOptions[2] ?? fontFamily;
  }

  return messages.reader.fontOptions[0] ?? fontFamily;
}

function getBackgroundClassName(backgroundColor: string) {
  if (backgroundColor === 'warm') {
    return 'border-border-subtle bg-surface-reader-warm';
  }

  if (backgroundColor === 'dark') {
    return 'border-fg-primary bg-surface-reader-dark';
  }

  return 'border-border-subtle bg-surface-reader';
}

function getTextColorClassName(textColor: string) {
  if (textColor === 'secondary') {
    return 'bg-fg-secondary';
  }

  if (textColor === 'tertiary') {
    return 'bg-fg-tertiary';
  }

  if (textColor === 'white') {
    return 'border border-border-subtle bg-surface';
  }

  return 'bg-fg-primary';
}
