import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  getTextColorForBackground,
  readerAppearanceRanges,
  readerBackgroundThemes,
  readerFontFamilies,
  readerReadingDirections,
  readerReadingModes,
} from '@/features/reader/config/appearanceSettings';
import {getReaderTextPalette} from '@/features/reader/models/readerTextPalette';
import type {ReadingSettingsViewModel} from '@/features/settings/hooks/useReadingSettingsViewModel';
import {
  getReaderBackgroundClassName,
  getReaderFontFamilyLabel,
} from '@/features/settings/models/readingSettingsPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {RangeSetting, SwitchSetting} from './ReadingSettingControls';
import {ReadingMarginSettingsSection} from './ReadingMarginSettingsSection';
import {SectionLabel} from './SettingsPrimitives';

export function TextReadingSettingsSection({
  viewModel,
}: {
  viewModel: ReadingSettingsViewModel;
}) {
  const {isLoading, settings} = viewModel;
  const palette = getReaderTextPalette(settings);

  return (
    <>
      <div className="border-t border-border-subtle pt-8">
        <SectionLabel>{messages.settings.readingForm.textReader}</SectionLabel>
      </div>

      {viewModel.showDoubleClickFullscreenSetting ? (
        <SwitchSetting
          disabled={isLoading}
          enabled={settings.doubleClickFullscreenMode}
          label={messages.settings.readingForm.doubleClickFullscreenMode}
          onToggle={(enabled) => viewModel.updateSetting('doubleClickFullscreenMode', enabled)}
        />
      ) : null}

      <div className="space-y-6">
        <SectionLabel>{messages.reader.typographyAndColors}</SectionLabel>
        <RangeSetting
          disabled={isLoading}
          label={messages.settings.fontSize}
          {...readerAppearanceRanges.fontSize}
          onChange={(value) => viewModel.updateSetting('fontSize', value)}
          value={settings.fontSize}
        />
        <div>
          <SectionLabel>{messages.settings.readingForm.fontFamily}</SectionLabel>
          <DropdownSelect
            buttonClassName="mt-3 px-4 py-2"
            className="w-48"
            disabled={isLoading}
            onChange={(value) => viewModel.updateSetting('fontFamily', value as typeof settings.fontFamily)}
            optionClassName="px-4 py-2 font-semibold"
            options={readerFontFamilies.map((fontFamily) => ({
              label: getReaderFontFamilyLabel(fontFamily),
              value: fontFamily,
            }))}
            value={settings.fontFamily}
            valueClassName="font-bold text-fg-primary"
          />
        </div>
        <div>
          <SectionLabel>{messages.settings.defaultTheme}</SectionLabel>
          <div className="mt-4 flex gap-4">
            {readerBackgroundThemes.map((backgroundColor) => (
              <button
                key={backgroundColor}
                aria-label={backgroundColor}
                className={`h-12 w-12 rounded-full border transition-shadow ${getReaderBackgroundClassName(backgroundColor)} ${
                  settings.backgroundColor === backgroundColor ? 'ring-2 ring-accent ring-offset-2' : ''
                }`}
                disabled={isLoading}
                onClick={() => viewModel.updateSettings({
                  backgroundColor,
                  textColor: getTextColorForBackground(backgroundColor),
                })}
                type="button"
              />
            ))}
          </div>
        </div>
        <div>
          <SectionLabel>{messages.settings.readingForm.textColor}</SectionLabel>
          <div className="mt-4 flex gap-4">
            {palette.choices.map(({id: textColor, color}) => (
              <button
                key={textColor}
                aria-label={textColor}
                style={{backgroundColor: color}}
                className={`h-12 w-12 rounded-full border border-border-subtle transition-shadow ${
                  palette.selected.id === textColor ? 'ring-2 ring-accent ring-offset-2' : ''
                }`}
                disabled={isLoading}
                onClick={() => viewModel.updateSetting('textColor', textColor)}
                type="button"
              />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <SectionLabel>{messages.reader.spacing}</SectionLabel>
        <RangeSetting
          disabled={isLoading}
          label={messages.settings.readingForm.lineHeight}
          {...readerAppearanceRanges.lineHeight}
          onChange={(value) => viewModel.updateSetting('lineHeight', value)}
          value={settings.lineHeight}
        />
        <RangeSetting
          disabled={isLoading}
          label={messages.settings.readingForm.paragraphSpacing}
          {...readerAppearanceRanges.paragraphSpacing}
          onChange={(value) => viewModel.updateSetting('paragraphSpacing', value)}
          value={settings.paragraphSpacing}
        />
        <RangeSetting
          disabled={isLoading}
          label={messages.settings.readingForm.letterSpacing}
          {...readerAppearanceRanges.letterSpacing}
          onChange={(value) => viewModel.updateSetting('letterSpacing', value)}
          value={settings.letterSpacing}
        />
        <RangeSetting
          disabled={isLoading}
          label={messages.settings.readingForm.contentWidth}
          {...readerAppearanceRanges.contentWidth}
          onChange={(value) => viewModel.updateSetting('contentWidth', value)}
          value={settings.contentWidth}
        />
      </div>

      <OptionGrid
        disabled={isLoading}
        label={messages.settings.readingForm.readingDirection}
        labels={messages.reader.readingDirectionOptions}
        onSelect={(readingDirection) => viewModel.updateSetting('readingDirection', readingDirection)}
        options={readerReadingDirections}
        value={settings.readingDirection}
      />
      <OptionGrid
        disabled={isLoading}
        label={messages.settings.readingForm.readingMode}
        labels={messages.reader.readingModeOptions}
        onSelect={(readingMode) => viewModel.updateSetting('readingMode', readingMode)}
        options={readerReadingModes}
        value={settings.readingMode}
      />

      <div className="space-y-4">
        <SectionLabel>{messages.reader.margins}</SectionLabel>
        <ReadingMarginSettingsSection
          disabled={isLoading}
          onUpdateSettings={viewModel.updateSettings}
          settings={settings}
        />
      </div>

      <div>
        <button
          className={themeClasses.controlButton}
          disabled={isLoading || viewModel.isSaving}
          onClick={viewModel.resetReaderToDefault}
          type="button"
        >
          {messages.common.default}
        </button>
      </div>
    </>
  );
}

function OptionGrid<TOption extends string>({
  disabled,
  label,
  labels,
  onSelect,
  options,
  value,
}: {
  disabled: boolean;
  label: string;
  labels: readonly string[];
  onSelect: (option: TOption) => void;
  options: readonly TOption[];
  value: TOption;
}) {
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {options.map((option, index) => (
          <button
            key={option}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              value === option
                ? 'bg-accent-soft text-accent ring-1 ring-accent'
                : 'bg-surface-muted text-fg-secondary hover:bg-surface'
            }`}
            disabled={disabled}
            onClick={() => onSelect(option)}
            type="button"
          >
            {labels[index]}
          </button>
        ))}
      </div>
    </div>
  );
}
