import {Columns3, RefreshCw, RotateCcw, Search} from 'lucide-react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  metadataColumnDefinitions,
  type MetadataManagerViewModel,
} from '@/features/settings/hooks/useMetadataManagerViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionTitle} from './SettingsPrimitives';

export function MetadataManagerToolbar({viewModel}: {viewModel: MetadataManagerViewModel}) {
  const canScrapeSelected = viewModel.selectedCount > 0 && !viewModel.isScraping;

  return (
    <>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 max-w-2xl">
          <SectionTitle>{messages.settings.metadataTitle}</SectionTitle>
          <p className={`text-sm ${themeClasses.textSecondary}`}>
            {messages.settings.metadataDescription}
          </p>
        </div>

        <button
          className={themeClasses.controlButtonPrimaryCompact}
          disabled={!canScrapeSelected}
          onClick={viewModel.scrapeSelectedBooks}
          type="button"
        >
          <RefreshCw className={`h-4 w-4 shrink-0 ${viewModel.isScraping ? 'animate-spin' : ''}`} />
          <span>
            {viewModel.isScraping
              ? messages.settings.metadataForm.scraping
              : messages.settings.metadataForm.scrapeSelected.replace(
                '{count}',
                String(viewModel.selectedCount),
              )}
          </span>
        </button>
      </div>

      <div className="relative z-40 space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-tertiary" />
            <input
              className="w-full rounded-xl border border-border-subtle bg-surface-muted py-2.5 pl-9 pr-4 text-sm text-fg-primary outline-none transition-colors focus:border-accent focus:bg-surface"
              onChange={(event) => viewModel.setQuery(event.target.value)}
              placeholder={messages.settings.metadataForm.searchPlaceholder}
              type="search"
              value={viewModel.query}
            />
          </div>

          <MetadataColumnPicker
            onReset={viewModel.resetMetadataColumns}
            onToggle={viewModel.toggleMetadataColumn}
            selectedColumnIds={viewModel.selectedMetadataColumnIds}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 md:flex-none">
            <FilterSelect
              label={messages.settings.metadataForm.shelf}
              onChange={viewModel.setSelectedShelfId}
              options={viewModel.shelfOptions.map((shelf) => ({label: shelf.name, value: shelf.id}))}
              placeholder={messages.settings.metadataForm.allShelves}
              value={viewModel.selectedShelfId}
            />
            <FilterSelect
              label={messages.settings.metadataForm.series}
              onChange={viewModel.setSelectedSeriesName}
              options={viewModel.seriesOptions}
              placeholder={messages.settings.metadataForm.allSeries}
              value={viewModel.selectedSeriesName}
            />
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
            <span className={`shrink-0 text-xs font-medium ${themeClasses.textSecondary}`}>
              {messages.settings.metadataForm.source}
            </span>
            <DropdownSelect
              buttonClassName="px-3 py-2"
              className="w-full md:w-44"
              onChange={(value) => viewModel.setSourceId(value as typeof viewModel.sourceId)}
              optionClassName="px-3 py-2"
              options={viewModel.sources.map((source) => ({label: source.name, value: source.id}))}
              value={viewModel.sourceId}
            />
          </div>
        </div>
      </div>
    </>
  );
}

function MetadataColumnPicker({
  onReset,
  onToggle,
  selectedColumnIds,
}: {
  onReset: () => void;
  onToggle: (columnId: (typeof metadataColumnDefinitions)[number]['id'], selected: boolean) => void;
  selectedColumnIds: Array<(typeof metadataColumnDefinitions)[number]['id']>;
}) {
  return (
    <details className="relative shrink-0">
      <summary className={`${themeClasses.controlButtonCompact} list-none cursor-pointer`}>
        <Columns3 className="h-4 w-4 shrink-0" />
        <span>{messages.settings.metadataForm.columns}</span>
        <span className="rounded-full bg-surface px-1.5 py-0.5 text-xs font-semibold text-fg-secondary">
          {selectedColumnIds.length}
        </span>
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-border-subtle bg-surface p-3 shadow-lg">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase text-fg-tertiary">
            {messages.settings.metadataForm.visibleColumns}
          </p>
          <button
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-strong"
            onClick={onReset}
            type="button"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {messages.common.default}
          </button>
        </div>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {metadataColumnDefinitions.map((definition) => {
            const checked = selectedColumnIds.includes(definition.id);

            return (
              <label
                key={definition.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm text-fg-primary hover:bg-surface-muted"
              >
                <input
                  checked={checked}
                  className="h-4 w-4 accent-accent"
                  disabled={checked && selectedColumnIds.length === 1}
                  onChange={(event) => onToggle(definition.id, event.target.checked)}
                  type="checkbox"
                />
                {definition.label}
              </label>
            );
          })}
        </div>
      </div>
    </details>
  );
}

function FilterSelect({
  label,
  onChange,
  options,
  placeholder,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: Array<{label: string; value: string}>;
  placeholder: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
      <span className={`shrink-0 text-xs font-medium ${themeClasses.textSecondary}`}>{label}</span>
      <DropdownSelect
        buttonClassName="px-3 py-2"
        className="w-full md:w-44"
        onChange={onChange}
        optionClassName="px-3 py-2"
        options={[{label: placeholder, value: ''}, ...options]}
        value={value}
      />
    </div>
  );
}
