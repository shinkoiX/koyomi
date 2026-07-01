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
import {
  mangaReaderAppearanceRanges,
  mangaReaderBackgroundColors,
  mangaReaderPageLayoutModes,
  mangaReaderPageTurnDirections,
  mangaReaderReadingModes,
} from '@/features/reader/config/mangaAppearanceSettings';
import type {SettingsShelfCard} from '@/features/library/models/types';
import {
  readingSettingsGlobalTargetId,
  toReadingSettingsShelfTargetId,
  useReadingSettingsViewModel,
  type ReadingSettingsTargetId,
} from '@/features/settings/hooks/useReadingSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {ReadingMarginSettingsSection} from './ReadingMarginSettingsSection';
import {SectionLabel, SectionTitle, SettingsSwitch} from './SettingsPrimitives';

interface ReadingSettingsPanelProps {
  shelves: SettingsShelfCard[];
}

export function ReadingSettingsPanel({shelves}: ReadingSettingsPanelProps) {
  const viewModel = useReadingSettingsViewModel();
  const targetOptions = [
    {label: messages.reader.scopeGlobal, value: readingSettingsGlobalTargetId},
    ...shelves.map((shelf) => ({
      label: shelf.name,
      value: toReadingSettingsShelfTargetId(shelf.id),
    })),
  ];

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.readingTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.readingDescription}</p>

      <div className="space-y-8">
        <div>
          <SectionLabel>{messages.settings.readingForm.settingsTarget}</SectionLabel>
          <DropdownSelect
            buttonClassName="mt-3 px-4 py-2"
            className="w-64 max-w-full"
            disabled={viewModel.isLoading}
            onChange={(value) => viewModel.updateTargetId(value as ReadingSettingsTargetId)}
            optionClassName="px-4 py-2 font-semibold"
            options={targetOptions}
            value={viewModel.targetId}
            valueClassName="font-bold text-fg-primary"
          />
        </div>

        <div className="border-t border-border-subtle pt-8">
          <SectionLabel>{messages.settings.readingForm.textReader}</SectionLabel>
        </div>

        <SwitchSetting
          disabled={viewModel.isLoading}
          enabled={viewModel.settings.doubleClickFullscreenMode}
          label={messages.settings.readingForm.doubleClickFullscreenMode}
          onToggle={(enabled) => viewModel.updateSetting('doubleClickFullscreenMode', enabled)}
        />

        <div className="space-y-6">
          <SectionLabel>{messages.reader.typographyAndColors}</SectionLabel>
          <RangeSetting
            disabled={viewModel.isLoading}
            label={messages.settings.fontSize}
            max={readerAppearanceRanges.fontSize.max}
            min={readerAppearanceRanges.fontSize.min}
            onChange={(value) => viewModel.updateSetting('fontSize', value)}
            step={readerAppearanceRanges.fontSize.step}
            value={viewModel.settings.fontSize}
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
        </div>

        <div className="space-y-6">
          <SectionLabel>{messages.reader.spacing}</SectionLabel>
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
                  readingMode: viewModel.settings.readingMode,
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
                disabled={viewModel.isLoading}
                onClick={() => viewModel.updateSetting('readingMode', readingMode)}
                type="button"
              >
                {messages.reader.readingModeOptions[index]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <SectionLabel>{messages.reader.margins}</SectionLabel>
          <ReadingMarginSettingsSection
            disabled={viewModel.isLoading}
            onUpdateSettings={viewModel.updateSettings}
            settings={viewModel.settings}
          />
        </div>

        <div>
          <button
            className={themeClasses.controlButton}
            disabled={viewModel.isLoading || viewModel.isSaving}
            onClick={viewModel.resetReaderToDefault}
            type="button"
          >
            {messages.common.default}
          </button>
        </div>

        <div className="space-y-6 border-t border-border-subtle pt-8">
          <SectionLabel>{messages.settings.readingForm.mangaReader}</SectionLabel>

          <SwitchSetting
            disabled={viewModel.isLoading}
            enabled={viewModel.mangaSettings.doubleClickFullscreenMode}
            label={messages.settings.readingForm.doubleClickFullscreenMode}
            onToggle={(enabled) => viewModel.updateMangaSetting('doubleClickFullscreenMode', enabled)}
          />

          <div>
            <SectionLabel>{messages.reader.background}</SectionLabel>
            <div className="mt-4 flex gap-4">
              {mangaReaderBackgroundColors.map((backgroundColor, index) => (
                <button
                  key={backgroundColor}
                  aria-label={messages.reader.mangaBackgroundOptions[index]}
                  className={`h-12 w-12 rounded-full border transition-shadow ${
                    getMangaBackgroundClassName(backgroundColor)
                  } ${viewModel.mangaSettings.backgroundColor === backgroundColor ? 'ring-2 ring-accent ring-offset-2' : ''}`}
                  disabled={viewModel.isLoading}
                  onClick={() => viewModel.updateMangaSetting('backgroundColor', backgroundColor)}
                  type="button"
                />
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>{messages.settings.readingForm.pageLayoutMode}</SectionLabel>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {mangaReaderPageLayoutModes.map((pageLayoutMode, index) => (
                <button
                  key={pageLayoutMode}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    viewModel.mangaSettings.pageLayoutMode === pageLayoutMode
                      ? 'bg-accent-soft text-accent ring-1 ring-accent'
                      : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                  }`}
                  disabled={viewModel.isLoading}
                  onClick={() => viewModel.updateMangaSetting('pageLayoutMode', pageLayoutMode)}
                  type="button"
                >
                  {messages.reader.mangaPageLayoutModeOptions[index]}
                </button>
              ))}
            </div>
          </div>

          {canConfigureDoublePageCover(viewModel.mangaSettings.pageLayoutMode) ? (
            <SwitchSetting
              disabled={viewModel.isLoading}
              enabled={viewModel.mangaSettings.doublePageIncludesCover}
              label={messages.settings.readingForm.doublePageIncludesCover}
              onToggle={(enabled) => viewModel.updateMangaSetting('doublePageIncludesCover', enabled)}
            />
          ) : null}

          <div>
            <SectionLabel>{messages.settings.readingForm.readingMode}</SectionLabel>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {mangaReaderReadingModes.map((readingMode, index) => (
                <button
                  key={readingMode}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    viewModel.mangaSettings.readingMode === readingMode
                      ? 'bg-accent-soft text-accent ring-1 ring-accent'
                      : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                  }`}
                  disabled={viewModel.isLoading}
                  onClick={() => viewModel.updateMangaSetting('readingMode', readingMode)}
                  type="button"
                >
                  {messages.reader.readingModeOptions[index]}
                </button>
              ))}
            </div>
          </div>

          {viewModel.mangaSettings.readingMode === 'pageTurn' ? (
            <div>
              <SectionLabel>{messages.settings.readingForm.pageTurnDirection}</SectionLabel>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {mangaReaderPageTurnDirections.map((pageTurnDirection, index) => (
                  <button
                    key={pageTurnDirection}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      viewModel.mangaSettings.pageTurnDirection === pageTurnDirection
                        ? 'bg-accent-soft text-accent ring-1 ring-accent'
                        : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                    }`}
                    disabled={viewModel.isLoading}
                    onClick={() => viewModel.updateMangaSetting('pageTurnDirection', pageTurnDirection)}
                    type="button"
                  >
                    {messages.reader.pageTurnDirectionOptions[index]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <RangeSetting
            disabled={viewModel.isLoading}
            label={messages.settings.readingForm.pageScale}
            max={mangaReaderAppearanceRanges.pageScale.max}
            min={mangaReaderAppearanceRanges.pageScale.min}
            onChange={(value) => viewModel.updateMangaSetting('pageScale', value)}
            step={mangaReaderAppearanceRanges.pageScale.step}
            suffix="%"
            value={viewModel.mangaSettings.pageScale}
          />

          <div>
            <button
              className={themeClasses.controlButton}
              disabled={viewModel.isLoading || viewModel.isSaving}
              onClick={viewModel.resetMangaToDefault}
              type="button"
            >
              {messages.common.default}
            </button>
          </div>
        </div>
      </div>

      {viewModel.errorMessage ? <p className={`text-sm ${themeClasses.errorText}`}>{viewModel.errorMessage}</p> : null}
    </div>
  );
}

function SwitchSetting({
  disabled,
  enabled,
  label,
  onToggle,
}: {
  disabled: boolean;
  enabled: boolean;
  label: string;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <SectionLabel>{label}</SectionLabel>
      <SettingsSwitch
        disabled={disabled}
        enabled={enabled}
        label={label}
        onToggle={onToggle}
      />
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
  suffix = '',
  value,
}: {
  disabled: boolean;
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  suffix?: string;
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
          <span className="w-12 text-center text-sm font-semibold text-fg-primary">{value}{suffix}</span>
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

function getMangaBackgroundClassName(backgroundColor: string) {
  if (backgroundColor === 'gray') {
    return 'border-border-subtle bg-surface-manga-gray';
  }

  if (backgroundColor === 'black') {
    return 'border-fg-primary bg-surface-manga-black';
  }

  return 'border-border-subtle bg-surface-manga-white';
}

function canConfigureDoublePageCover(pageLayoutMode: string) {
  return pageLayoutMode === 'adaptive' || pageLayoutMode === 'double';
}
