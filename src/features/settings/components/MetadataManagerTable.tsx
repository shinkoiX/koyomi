import {CheckCircle2, FileSearch, RefreshCw, XCircle} from 'lucide-react';
import {Fragment, useRef} from 'react';
import type {PointerEvent} from 'react';

import {
  formatMetadataSeriesName,
  getDefaultMetadataColumnWidth,
  getMetadataColumnValue,
  getMetadataFileColumnId,
  metadataColumnDefinitions,
  type MetadataManagerViewModel,
} from '@/features/settings/hooks/useMetadataManagerViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

const actionColumnWidth = 176;

export function MetadataManagerTable({viewModel}: {viewModel: MetadataManagerViewModel}) {
  const visibleColumns = metadataColumnDefinitions
    .filter((definition) => viewModel.selectedMetadataColumnIds.includes(definition.id));
  const fileColumnId = getMetadataFileColumnId();
  const fileColumnWidth =
    viewModel.metadataColumnWidths[fileColumnId] ?? getDefaultMetadataColumnWidth(fileColumnId);
  const tableWidth = 48 + fileColumnWidth + actionColumnWidth + visibleColumns.reduce(
    (sum, definition) =>
      sum + (viewModel.metadataColumnWidths[definition.id] ?? getDefaultMetadataColumnWidth(definition.id)),
    0,
  );

  return (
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
              {visibleColumns.map((definition) => (
                <Fragment key={definition.id}>
                  <ResizableHeaderCell
                    columnId={definition.id}
                    label={definition.label}
                    onResize={viewModel.resizeMetadataColumn}
                    width={
                      viewModel.metadataColumnWidths[definition.id]
                      ?? getDefaultMetadataColumnWidth(definition.id)
                    }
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
                      onChange={(event) =>
                        viewModel.toggleBookSelection(book.bookFileId, event.target.checked)}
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
                  {visibleColumns.map((definition) => {
                    const columnWidth =
                      viewModel.metadataColumnWidths[definition.id]
                      ?? getDefaultMetadataColumnWidth(definition.id);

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
        onPointerDown={(event) => {
          event.preventDefault();
          dragStartRef.current = {startWidth: width, startX: event.clientX};
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const dragStart = dragStartRef.current;
          if (dragStart) {
            onResize(columnId, dragStart.startWidth + event.clientX - dragStart.startX);
          }
        }}
        onPointerUp={stopResize}
        type="button"
      />
    </th>
  );
}

function MetadataComparisonCell({
  currentValue,
  previousValue,
}: {
  currentValue: string;
  previousValue: string | null;
}) {
  const currentText = currentValue || messages.settings.metadataForm.emptyValue;
  const previousText = previousValue || messages.settings.metadataForm.emptyValue;
  const hasChanged =
    previousValue !== null && currentValue.trim() !== previousValue.trim();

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
