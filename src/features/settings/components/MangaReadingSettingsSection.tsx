import {
  mangaReaderAppearanceRanges,
  mangaReaderBackgroundColors,
  mangaReaderPageLayoutModes,
  mangaReaderPageTurnDirections,
  mangaReaderReadingModes,
} from '@/features/reader/config/mangaAppearanceSettings';
import type {ReadingSettingsViewModel} from '@/features/settings/hooks/useReadingSettingsViewModel';
import {
  canConfigureDoublePageCover,
  getMangaBackgroundClassName,
} from '@/features/settings/models/readingSettingsPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {RangeSetting, SwitchSetting} from './ReadingSettingControls';
import {SectionLabel} from './SettingsPrimitives';

export function MangaReadingSettingsSection({
  viewModel,
}: {
  viewModel: ReadingSettingsViewModel;
}) {
  const {isLoading, mangaSettings} = viewModel;

  return (
    <div className="space-y-6 border-t border-border-subtle pt-8">
      <SectionLabel>{messages.settings.readingForm.mangaReader}</SectionLabel>

      {viewModel.showDoubleClickFullscreenSetting ? (
        <SwitchSetting
          disabled={isLoading}
          enabled={mangaSettings.doubleClickFullscreenMode}
          label={messages.settings.readingForm.doubleClickFullscreenMode}
          onToggle={(enabled) => viewModel.updateMangaSetting('doubleClickFullscreenMode', enabled)}
        />
      ) : null}

      <div>
        <SectionLabel>{messages.reader.background}</SectionLabel>
        <div className="mt-4 flex gap-4">
          {mangaReaderBackgroundColors.map((backgroundColor, index) => (
            <button
              key={backgroundColor}
              aria-label={messages.reader.mangaBackgroundOptions[index]}
              className={`h-12 w-12 rounded-full border transition-shadow ${
                getMangaBackgroundClassName(backgroundColor)
              } ${mangaSettings.backgroundColor === backgroundColor ? 'ring-2 ring-accent ring-offset-2' : ''}`}
              disabled={isLoading}
              onClick={() => viewModel.updateMangaSetting('backgroundColor', backgroundColor)}
              type="button"
            />
          ))}
        </div>
      </div>

      <OptionGrid
        disabled={isLoading}
        label={messages.settings.readingForm.pageLayoutMode}
        labels={messages.reader.mangaPageLayoutModeOptions}
        onSelect={(pageLayoutMode) => viewModel.updateMangaSetting('pageLayoutMode', pageLayoutMode)}
        options={mangaReaderPageLayoutModes}
        value={mangaSettings.pageLayoutMode}
      />

      {canConfigureDoublePageCover(mangaSettings.pageLayoutMode) ? (
        <SwitchSetting
          disabled={isLoading}
          enabled={mangaSettings.doublePageIncludesCover}
          label={messages.settings.readingForm.doublePageIncludesCover}
          onToggle={(enabled) => viewModel.updateMangaSetting('doublePageIncludesCover', enabled)}
        />
      ) : null}

      <OptionGrid
        disabled={isLoading}
        label={messages.settings.readingForm.readingMode}
        labels={messages.reader.readingModeOptions}
        onSelect={(readingMode) => viewModel.updateMangaSetting('readingMode', readingMode)}
        options={mangaReaderReadingModes}
        value={mangaSettings.readingMode}
      />

      {mangaSettings.readingMode === 'pageTurn' ? (
        <OptionGrid
          disabled={isLoading}
          label={messages.settings.readingForm.pageTurnDirection}
          labels={messages.reader.pageTurnDirectionOptions}
          onSelect={(direction) => viewModel.updateMangaSetting('pageTurnDirection', direction)}
          options={mangaReaderPageTurnDirections}
          value={mangaSettings.pageTurnDirection}
        />
      ) : null}

      <RangeSetting
        disabled={isLoading}
        label={messages.settings.readingForm.pageScale}
        {...mangaReaderAppearanceRanges.pageScale}
        onChange={(value) => viewModel.updateMangaSetting('pageScale', value)}
        suffix="%"
        value={mangaSettings.pageScale}
      />

      <div>
        <button
          className={themeClasses.controlButton}
          disabled={isLoading || viewModel.isSaving}
          onClick={viewModel.resetMangaToDefault}
          type="button"
        >
          {messages.common.default}
        </button>
      </div>
    </div>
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
