import {DropdownSelect} from '@/components/shared/DropdownSelect';
import type {SettingsShelfCard} from '@/features/library/models/types';
import {
  useReadingSettingsViewModel,
} from '@/features/settings/hooks/useReadingSettingsViewModel';
import {
  readingSettingsGlobalTargetId,
  toReadingSettingsShelfTargetId,
  type ReadingSettingsTargetId,
} from '@/features/settings/models/readingSettingsTarget';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {MangaReadingSettingsSection} from './MangaReadingSettingsSection';
import {SectionLabel, SectionTitle} from './SettingsPrimitives';
import {TextReadingSettingsSection} from './TextReadingSettingsSection';

export function ReadingSettingsPanel({shelves}: {shelves: SettingsShelfCard[]}) {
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

        <TextReadingSettingsSection viewModel={viewModel} />
        <MangaReadingSettingsSection viewModel={viewModel} />
      </div>

      {viewModel.errorMessage ? (
        <p className={`text-sm ${themeClasses.errorText}`}>{viewModel.errorMessage}</p>
      ) : null}
    </div>
  );
}
