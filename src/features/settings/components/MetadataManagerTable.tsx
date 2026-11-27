import {CheckCircle2, ChevronLeft, ChevronRight, FileSearch, RefreshCw, XCircle} from 'lucide-react';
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
import {useTableHorizontalScroll} from '@/features/settings/hooks/useTableHorizontalScroll';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

const checkboxColumnWidth = 48;
const actionColumnWidth = 132;

export function MetadataManagerTable({viewModel}: {viewModel: MetadataManagerViewModel}) {
  const visibleColumns = metadataColumnDefinitions
    .filter((definition) => viewModel.selectedMetadataColumnIds.includes(definition.id));
  const fileColumnId = getMetadataFileColumnId();
  const fileColumnWidth =
    viewModel.metadataColumnWidths[fileColumnId] ?? getDefaultMetadataColumnWidth(fileColumnId);
  const tableWidth = checkboxColumnWidth + fileColumnWidth + actionColumnWidth + visibleColumns.reduce(
    (sum, definition) =>
      sum + (viewModel.metadataColumnWidths[definition.id] ?? getDefaultMetadataColumnWidth(definition.id)),
    0,
  );
  const horizontalScroll = useTableHorizontalScroll(
    `${viewModel.isLoading}:${viewModel.filteredBooks.length}:${tableWidth}`,
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {!viewModel.isLoading && viewModel.totalBookCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface-muted/50 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`font-medium ${themeClasses.textSecondary}`}>
              {messages.settings.metadataForm.booksCount(
                viewModel.filteredBooks.length,
                viewModel.totalBookCount,
              )}
            </span>
            {viewModel.selectedCount > 0 ? (
              <>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent">
                  {messages.settings.metadataForm.selectedCountLabel(viewModel.selectedCount)}
                </span>
                <button
                  className="font-medium text-fg-secondary transition-colors hover:text-fg-primary"
                  onClick={viewModel.clearSelection}
                  type="button"
                >
                  {messages.settings.metadataForm.clearSelection}
                </button>
              </>
            ) : null}
          </div>

          {horizontalScroll.hasHorizontalOverflow ? (
            <div className="flex items-center gap-1.5">
              <button
                aria-label={messages.settings.metadataForm.scrollLeft}
                className="inline-flex items-center justify-center rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!horizontalScroll.canScrollLeft}
                onClick={() => horizontalScroll.scrollByStep(-1)}
                title={messages.settings.metadataForm.scrollLeft}
                type="button"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                aria-label={messages.settings.metadataForm.scrollRight}
                className="inline-flex items-center justify-center rounded-lg border border-border-subtle bg-surface p-1.5 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!horizontalScroll.canScrollRight}
                onClick={() => horizontalScroll.scrollByStep(1)}
                title={messages.settings.metadataForm.scrollRight}
                type="button"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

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
        <div
          ref={horizontalScroll.scrollContainerRef}
          className={`overflow-auto ${horizontalScroll.isDragging ? 'select-none' : ''}`}
          onClickCapture={horizontalScroll.onClickCapture}
          onPointerDown={horizontalScroll.onPointerDown}
          style={{
            cursor: horizontalScroll.isDragging ? 'grabbing' : undefined,
            maxHeight: 'calc(100vh - 20rem)',
            minHeight: '18rem',
          }}
        >
          <table
            ref={horizontalScroll.tableRef}
            className="table-fixed border-collapse"
            style={{minWidth: '100%', width: tableWidth}}
          >
            <thead ref={horizontalScroll.headerRef}>
              <tr className="border-b border-border-subtle bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-fg-tertiary">
                <th
                  className="sticky left-0 top-0 bg-surface-muted px-4 py-3"
                  style={{width: checkboxColumnWidth, zIndex: 30}}
                >
                  <input
                    checked={viewModel.isAllVisibleSelected}
                    className="h-4 w-4 accent-accent"
                    disabled={viewModel.filteredBooks.length === 0}
                    onChange={(event) => viewModel.toggleAllVisible(event.target.checked)}
                    type="checkbox"
                  />
                </th>
                <ResizableHeaderCell
                  className="bg-surface-muted metadata-sticky-file"
                  columnId={fileColumnId}
                  label={messages.settings.metadataForm.fileColumn}
                  onResize={viewModel.resizeMetadataColumn}
                  width={fileColumnWidth}
                  zIndex={30}
                />
                {visibleColumns.map((definition) => (
                  <Fragment key={definition.id}>
                    <ResizableHeaderCell
                      className="z-20 bg-surface-muted"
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
                <th
                  className="sticky top-0 bg-surface-muted px-4 py-3 text-right metadata-sticky-action"
                  style={{width: actionColumnWidth, zIndex: 30}}
                >
                  {messages.settings.metadataForm.actionColumn}
                </th>
              </tr>
            </thead>
            <tbody>
              {viewModel.filteredBooks.map((book) => {
                const result = viewModel.getResult(book.bookFileId);
                const isBookScraping = viewModel.getIsBookScraping(book.bookFileId);
                const isSelected = viewModel.selectedBookFileIds.has(book.bookFileId);
                const rowBackgroundClass = isSelected ? 'bg-accent-soft' : 'bg-surface';

                return (
                  <tr
                    key={book.bookFileId}
                    className={`cursor-pointer border-b border-border-subtle align-top transition-colors last:border-b-0 ${
                      isSelected ? 'bg-accent-soft' : 'metadata-row'
                    }`}
                    onClick={() => viewModel.openMetadataEditor(book)}
                  >
                    <td
                      className={`sticky left-0 z-10 px-4 py-3.5 transition-colors ${rowBackgroundClass}`}
                      style={{width: checkboxColumnWidth}}
                    >
                      <input
                        checked={isSelected}
                        className="h-4 w-4 accent-accent"
                        onChange={(event) =>
                          viewModel.toggleBookSelection(book.bookFileId, event.target.checked)}
                        onClick={(event) => event.stopPropagation()}
                        type="checkbox"
                      />
                    </td>
                    <td
                      className={`metadata-sticky-file z-10 px-4 py-3.5 transition-colors ${rowBackgroundClass}`}
                      style={{width: fileColumnWidth}}
                    >
                      <div className="min-w-0" style={{maxWidth: fileColumnWidth - 32}}>
                        <div className="flex items-center gap-2">
                          <FileSearch className="h-4 w-4 shrink-0 text-fg-tertiary" />
                          <p className="truncate text-sm font-medium text-fg-primary" title={book.fileName}>
                            {book.fileName}
                          </p>
                        </div>
                        <p
                          className={`mt-1 truncate text-xs ${themeClasses.textSecondary}`}
                          title={`${book.shelfName} / ${formatMetadataSeriesName(book)} / ${book.storedPath}`}
                        >
                          {book.shelfName} / {formatMetadataSeriesName(book)}
                        </p>
                      </div>
                    </td>
                    {visibleColumns.map((definition) => {
                      const columnWidth =
                        viewModel.metadataColumnWidths[definition.id]
                        ?? getDefaultMetadataColumnWidth(definition.id);

                      return (
                        <td key={definition.id} className="px-4 py-3.5" style={{width: columnWidth}}>
                          <MetadataComparisonCell
                            currentValue={getMetadataColumnValue(book.currentMetadata, definition.id)}
                            previousValue={result?.status === 'applied'
                              ? getMetadataColumnValue(result.previousMetadata, definition.id)
                              : null}
                          />
                        </td>
                      );
                    })}
                    <td
                      className={`metadata-sticky-action z-10 px-4 py-3.5 transition-colors ${rowBackgroundClass}`}
                      style={{width: actionColumnWidth}}
                    >
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          className={`${themeClasses.controlButtonCompact} px-3 py-1.5 text-xs`}
                          disabled={viewModel.isScraping}
                          onClick={(event) => {
                            event.stopPropagation();
                            void viewModel.scrapeBook(book.bookFileId);
                          }}
                          type="button"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isBookScraping ? 'animate-spin' : ''}`} />
                          <span>
                            {isBookScraping
                              ? messages.settings.metadataForm.scraping
                              : messages.settings.metadataForm.scrapeOne}
                          </span>
                        </button>
                        {result ? <ResultBadge status={result.status} error={result.error} /> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function ResizableHeaderCell({
  className = '',
  columnId,
  label,
  onResize,
  width,
  zIndex,
}: {
  className?: string;
  columnId: string;
  label: string;
  onResize: (columnId: string, width: number) => void;
  width: number;
  zIndex?: number;
}) {
  const dragStartRef = useRef<{startX: number; startWidth: number} | null>(null);

  function stopResize(event: PointerEvent<HTMLButtonElement>) {
    if (dragStartRef.current) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragStartRef.current = null;
  }

  return (
    <th className={`sticky top-0 px-4 py-3 ${className}`} style={{width, zIndex}}>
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
  const hasCurrentValue = currentValue.trim().length > 0;
  const currentText = hasCurrentValue ? currentValue : messages.settings.metadataForm.emptyCell;
  const previousText = previousValue?.trim() ? previousValue : messages.settings.metadataForm.emptyCell;
  const hasChanged =
    previousValue !== null && currentValue.trim() !== previousValue.trim();

  return (
    <div className="min-w-0">
      <p
        className={`line-clamp-2 text-sm ${
          hasChanged
            ? 'font-medium text-success'
            : hasCurrentValue
              ? 'font-medium text-fg-primary'
              : 'text-fg-tertiary'
        }`}
        title={hasCurrentValue ? currentText : undefined}
      >
        {currentText}
      </p>
      {hasChanged ? (
        <p
          className="mt-1.5 line-clamp-2 border-t border-border-subtle pt-1.5 text-xs text-fg-secondary"
          title={previousValue?.trim() ? previousText : undefined}
        >
          {previousText}
        </p>
      ) : null}
    </div>
  );
}

function ResultBadge({error, status}: {error?: string; status: 'applied' | 'error' | 'skipped'}) {
  if (status === 'applied') {
    return (
      <p className="inline-flex items-center gap-1 text-xs font-medium text-success">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {messages.settings.metadataForm.applied}
      </p>
    );
  }

  return (
    <p className="inline-flex max-w-full items-center gap-1 truncate text-xs font-medium text-danger" title={error}>
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      {error || messages.settings.metadataForm.failed}
    </p>
  );
}
