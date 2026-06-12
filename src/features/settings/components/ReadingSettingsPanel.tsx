import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  getTextColorForBackground,
  readerAppearanceRanges,
  readerBackgroundThemes,
  readerColorThemes,
  readerFontFamilies,
  readerReadingStyles,
} from '@/features/reader/config/appearanceSettings';
import {useReadingSettingsViewModel} from '@/features/settings/hooks/useReadingSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

export function ReadingSettingsPanel() {
  const viewModel = useReadingSettingsViewModel();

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
          <SectionLabel>{messages.settings.readingForm.readingStyle}</SectionLabel>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {readerReadingStyles.map((readingStyle, index) => (
              <button
                key={readingStyle}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  viewModel.settings.readingStyle === readingStyle
                    ? 'bg-accent-soft text-accent ring-1 ring-accent'
                    : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                }`}
                disabled={viewModel.isLoading}
                onClick={() => viewModel.updateSetting('readingStyle', readingStyle)}
                type="button"
              >
                {messages.reader.readingStyleOptions[index]}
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
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <SectionLabel>{label}</SectionLabel>
        <span className="text-sm font-semibold text-fg-primary">{value}</span>
      </div>
      <input
        className="mt-4 w-full accent-accent"
        disabled={disabled}
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.target.value))}
        step={step}
        type="range"
        value={value}
      />
    </div>
  );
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
