import {CheckCircle2, Columns3, FileSearch, RefreshCw, RotateCcw, Search, XCircle} from 'lucide-react';
import {Fragment, useRef} from 'react';
import type {PointerEvent} from 'react';

import {
  formatMetadataSeriesName,
  getMetadataColumnValue,
  getDefaultMetadataColumnWidth,
  getMetadataFileColumnId,
  metadataColumnDefinitions,
  useMetadataManagerViewModel,
} from '@/features/settings/hooks/useMetadataManagerViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice, SectionTitle} from './SettingsPrimitives';
import {MetadataCandidateModal} from './MetadataCandidateModal';
import {MetadataEditModal} from './MetadataEditModal';

export function MetadataManagerPanel() {
  const viewModel = useMetadataManagerViewModel();
  const canScrapeSelected = viewModel.selectedCount > 0 && !viewModel.isScraping;
  const visibleMetadataColumns = metadataColumnDefinitions
    .filter((definition) => viewModel.selectedMetadataColumnIds.includes(definition.id));
  const fileColumnId = getMetadataFileColumnId();
  const fileColumnWidth = viewModel.metadataColumnWidths[fileColumnId] ?? getDefaultMetadataColumnWidth(fileColumnId);
  const actionColumnWidth = 176;
  const tableWidth = 48 + fileColumnWidth + actionColumnWidth + visibleMetadataColumns.reduce((sum, definition) => (
    sum + (viewModel.metadataColumnWidths[definition.id] ?? getDefaultMetadataColumnWidth(definition.id))
  ), 0);

  return (
    <>
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="max-w-2xl">
          <SectionTitle>{messages.settings.metadataTitle}</SectionTitle>
          <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.metadataDescription}</p>
        </div>

        <button
          className={themeClasses.controlButtonPrimaryCompact}
          disabled={!canScrapeSelected}
          onClick={viewModel.scrapeSelectedBooks}
          type="button"
        >
          <RefreshCw className={`h-4 w-4 ${viewModel.isScraping ? 'animate-spin' : ''}`} />
          {viewModel.isScraping
            ? messages.settings.metadataForm.scraping
            : messages.settings.metadataForm.scrapeSelected.replace('{count}', String(viewModel.selectedCount))}
        </button>
      </div>

      {viewModel.errorMessage ? <InlineNotice>{viewModel.errorMessage}</InlineNotice> : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-4 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-tertiary" />
          <input
            className="w-full rounded-xl border border-border-subtle bg-surface-muted py-2.5 pl-9 pr-3 text-sm text-fg-primary outline-none transition-colors focus:border-accent focus:bg-surface"
            onChange={(event) => viewModel.setQuery(event.target.value)}
            placeholder={messages.settings.metadataForm.searchPlaceholder}
            type="search"
            value={viewModel.query}
          />
        </div>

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

        <div className="flex shrink-0 items-center gap-2">
          <span className={`text-xs font-medium ${themeClasses.textSecondary}`}>
            {messages.settings.metadataForm.source}
          </span>
          <select
            className="rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-fg-primary outline-none focus:border-accent"
            onChange={(event) => viewModel.setSourceId(event.target.value as typeof viewModel.sourceId)}
            value={viewModel.sourceId}
          >
            {viewModel.sources.map((source) => (
              <option key={source.id} value={source.id}>{source.name}</option>
            ))}
          </select>
        </div>

        <ColumnPicker
          onReset={viewModel.resetMetadataColumns}
          onToggle={viewModel.toggleMetadataColumn}
          selectedColumnIds={viewModel.selectedMetadataColumnIds}
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface">
        {viewModel.isLoading ? (
          <div className={`px-4 py-10 text-center text-sm ${themeClasses.textSecondary}`}>
            {messages.settings.metadataForm.loading}
          </div>
        ) : null}

        {!viewModel.isLoading && viewModel.filteredBooks.length === 0 ? (
          <div className="px-4 py-10">
            <InlineNotice tone="muted">{messages.settings.metadataForm.empty}</InlineNotice>
          </div>
        ) : null}

        {!viewModel.isLoading && viewModel.filteredBooks.length > 0 ? (
          <table className="table-fixed border-collapse" style={{width: tableWidth}}>
            <thead>
              <tr className="border-b border-border-subtle bg-surface-muted text-left text-xs font-semibold uppercase text-fg-tertiary">
                <th className="w-12 px-4 py-3">
                  <input
                    checked={viewModel.isAllVisibleSelected}
                    className="h-4 w-4 accent-accent"
                    disabled={viewModel.filteredBooks.length === 0}
                    onChange={(event) => viewModel.toggleAllVisible(event.target.checked)}
                    type="checkbox"
                  />
                </th>
                <ResizableHeaderCell
                  columnId={fileColumnId}
                  label={messages.settings.metadataForm.fileColumn}
                  onResize={viewModel.resizeMetadataColumn}
                  width={fileColumnWidth}
                />
                {visibleMetadataColumns.map((definition) => (
                  <Fragment key={definition.id}>
                    <ResizableHeaderCell
                      columnId={definition.id}
                      label={definition.label}
                      onResize={viewModel.resizeMetadataColumn}
                      width={viewModel.metadataColumnWidths[definition.id] ?? getDefaultMetadataColumnWidth(definition.id)}
                    />
                  </Fragment>
                ))}
                <th className="px-4 py-3 text-right" style={{width: actionColumnWidth}}>
                  {messages.settings.metadataForm.actionColumn}
                </th>
              </tr>
            </thead>
            <tbody>
              {viewModel.filteredBooks.map((book) => {
                const result = viewModel.getResult(book.bookFileId);
                const isBookScraping = viewModel.getIsBookScraping(book.bookFileId);

                return (
                  <tr
                    key={book.bookFileId}
                    className="cursor-pointer border-b border-border-subtle align-top transition-colors hover:bg-surface-muted/60 last:border-b-0"
                    onClick={() => viewModel.openMetadataEditor(book)}
                  >
                    <td className="px-4 py-4">
                      <input
                        checked={viewModel.selectedBookFileIds.has(book.bookFileId)}
                        className="h-4 w-4 accent-accent"
                        onChange={(event) => {
                          viewModel.toggleBookSelection(book.bookFileId, event.target.checked);
                        }}
                        onClick={(event) => event.stopPropagation()}
                        type="checkbox"
                      />
                    </td>
                    <td className="px-4 py-4" style={{width: fileColumnWidth}}>
                      <div className="min-w-0" style={{maxWidth: fileColumnWidth - 32}}>
                        <div className="flex items-center gap-2">
                          <FileSearch className="h-4 w-4 shrink-0 text-fg-tertiary" />
                          <p className="truncate text-sm font-medium text-fg-primary" title={book.fileName}>
                            {book.fileName}
                          </p>
                        </div>
                        <p className={`mt-1 truncate text-xs ${themeClasses.textSecondary}`} title={book.storedPath}>
                          {book.shelfName} / {formatMetadataSeriesName(book)} / {book.storedPath}
                        </p>
                      </div>
                    </td>
                    {visibleMetadataColumns.map((definition) => {
                      const columnWidth = viewModel.metadataColumnWidths[definition.id] ?? getDefaultMetadataColumnWidth(definition.id);

                      return (
                        <td key={definition.id} className="px-4 py-4" style={{width: columnWidth}}>
                          <MetadataComparisonCell
                            currentValue={getMetadataColumnValue(book.currentMetadata, definition.id)}
                            previousValue={result?.status === 'applied'
                              ? getMetadataColumnValue(result.previousMetadata, definition.id)
                              : null}
                          />
                        </td>
                      );
                    })}
                    <td className="px-4 py-4" style={{width: actionColumnWidth}}>
                      <div className="flex flex-col items-end gap-2">
                        <button
                          className={themeClasses.controlButtonCompact}
                          disabled={viewModel.isScraping}
                          onClick={(event) => {
                            event.stopPropagation();
                            void viewModel.scrapeBook(book.bookFileId);
                          }}
                          type="button"
                        >
                          <RefreshCw className={`h-4 w-4 ${isBookScraping ? 'animate-spin' : ''}`} />
                          {isBookScraping
                            ? messages.settings.metadataForm.scraping
                            : messages.settings.metadataForm.scrapeOne}
                        </button>
                        {result ? <ResultBadge status={result.status} error={result.error} /> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </div>
    </div>
    <MetadataEditModal
      book={viewModel.editingBook}
      draft={viewModel.metadataDraft}
      error={viewModel.editErrorMessage}
      isSaving={viewModel.isSavingEdit}
      onChange={viewModel.updateMetadataDraftValue}
      onClose={viewModel.closeMetadataEditor}
      onSave={viewModel.saveMetadataEditor}
    />
    <MetadataCandidateModal
      book={viewModel.candidateBook}
      candidates={viewModel.metadataCandidates}
      draft={viewModel.candidateDraft}
      error={viewModel.candidateErrorMessage}
      isApplying={viewModel.isApplyingCandidate}
      isSearching={viewModel.isSearchingCandidates}
      onApply={viewModel.applyCandidate}
      onChange={viewModel.updateCandidateDraftValue}
      onClose={viewModel.closeCandidateSearch}
      onSearch={viewModel.searchCandidates}
    />
    </>
  );
}

function ResizableHeaderCell({
  columnId,
  label,
  onResize,
  width,
}: {
  columnId: string;
  label: string;
  onResize: (columnId: string, width: number) => void;
  width: number;
}) {
  const dragStartRef = useRef<{startX: number; startWidth: number} | null>(null);

  function startResize(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    dragStartRef.current = {
      startWidth: width,
      startX: event.clientX,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updateResize(event: PointerEvent<HTMLButtonElement>) {
    const dragStart = dragStartRef.current;

    if (!dragStart) {
      return;
    }

    onResize(columnId, dragStart.startWidth + event.clientX - dragStart.startX);
  }

  function stopResize(event: PointerEvent<HTMLButtonElement>) {
    if (dragStartRef.current) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStartRef.current = null;
  }

  return (
    <th className="relative px-4 py-3" style={{width}}>
      <span className="block truncate">{label}</span>
      <button
        aria-label={messages.settings.metadataForm.resizeColumn.replace('{column}', label)}
        className="absolute right-0 top-0 h-full w-3 cursor-col-resize touch-none border-r border-transparent hover:border-accent focus:border-accent focus:outline-none"
        onPointerCancel={stopResize}
        onPointerDown={startResize}
        onPointerMove={updateResize}
        onPointerUp={stopResize}
        type="button"
      />
    </th>
  );
}

function ColumnPicker({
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
        <Columns3 className="h-4 w-4" />
        {messages.settings.metadataForm.columns}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-border-subtle bg-surface p-3 shadow-lg">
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
        <div className="space-y-1">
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
    <div className="flex shrink-0 items-center gap-2">
      <span className={`text-xs font-medium ${themeClasses.textSecondary}`}>{label}</span>
      <select
        className="max-w-44 rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-fg-primary outline-none focus:border-accent"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}

function MetadataComparisonCell({currentValue, previousValue}: {currentValue: string; previousValue: string | null}) {
  const currentText = currentValue || messages.settings.metadataForm.emptyValue;
  const previousText = previousValue || messages.settings.metadataForm.emptyValue;
  const hasChanged = previousValue !== null && normalizeComparisonText(currentValue) !== normalizeComparisonText(previousValue);

  return (
    <div className="min-w-0">
      <p
        className={`line-clamp-2 text-sm font-medium ${hasChanged ? 'text-success' : 'text-fg-primary'}`}
        title={currentText}
      >
        {currentText}
      </p>
      {hasChanged ? (
        <p className="mt-2 line-clamp-2 border-t border-border-subtle pt-2 text-sm text-fg-primary" title={previousText}>
          {previousText}
        </p>
      ) : null}
    </div>
  );
}

function normalizeComparisonText(value: string | null) {
  return (value ?? '').trim();
}

function ResultBadge({error, status}: {error?: string; status: 'applied' | 'error' | 'skipped'}) {
  if (status === 'applied') {
    return (
      <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-success">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {messages.settings.metadataForm.applied}
      </p>
    );
  }

  return (
    <p className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-xs font-medium text-danger" title={error}>
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      {error || messages.settings.metadataForm.failed}
    </p>
  );
}
