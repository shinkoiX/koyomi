import {useCallback, useEffect, useState} from 'react';

import type {
  MetadataBookItem,
  MetadataBooksPayload,
  MetadataScrapeSourceId,
} from '@/features/library/models/types';
import {useMetadataBookFilters} from '@/features/settings/hooks/useMetadataBookFilters';
import {useMetadataCandidateSearch} from '@/features/settings/hooks/useMetadataCandidateSearch';
import {useMetadataColumnSettings} from '@/features/settings/hooks/useMetadataColumnSettings';
import {useMetadataEditor} from '@/features/settings/hooks/useMetadataEditor';
import {useMetadataJobs} from '@/features/settings/hooks/useMetadataJobs';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export {formatMetadataSeriesName} from '@/features/settings/hooks/useMetadataBookFilters';
export {
  getDefaultMetadataColumnWidth,
  getMetadataColumnValue,
  getMetadataFileColumnId,
  metadataColumnDefinitions,
} from '@/features/settings/models/metadataColumns';

const metadataBooksFallback: MetadataBooksPayload = {books: [], sources: []};

export function useMetadataManagerViewModel() {
  const [payload, setPayload] = useState<MetadataBooksPayload>(metadataBooksFallback);
  const [selectedBookFileIds, setSelectedBookFileIds] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const [selectedShelfId, setSelectedShelfId] = useState('');
  const [selectedSeriesName, setSelectedSeriesName] = useState('');
  const [sourceId, setSourceId] = useState<MetadataScrapeSourceId>('');
  const [loadErrorMessage, setLoadErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const activeSource = payload.sources.find((source) => source.id === sourceId)
    ?? payload.sources[0]
    ?? null;
  const activeSourceId = activeSource?.id ?? '';
  const activeSourceSupportsCandidates = activeSource?.supportsCandidates === true;
  const {filteredBooks, seriesOptions, shelfOptions} = useMetadataBookFilters({
    payload,
    query,
    selectedSeriesName,
    selectedShelfId,
  });
  const metadataColumnSettings = useMetadataColumnSettings();
  const removeSelectedBookFileIds = useCallback((bookFileIds: string[]) => {
    setSelectedBookFileIds((current) => {
      const next = new Set(current);

      for (const bookFileId of bookFileIds) {
        next.delete(bookFileId);
      }

      return next;
    });
  }, []);
  const updatePayloadBook = useCallback((updatedBook: MetadataBookItem) => {
    setPayload((current) => ({
      ...current,
      books: current.books.map((book) =>
        book.bookFileId === updatedBook.bookFileId ? updatedBook : book),
    }));
  }, []);
  const jobs = useMetadataJobs({
    activeSourceId,
    onAppliedBookFileIds: removeSelectedBookFileIds,
    onBooksRefresh: setPayload,
  });
  const {loadRecentMetadataJobs} = jobs;
  const candidates = useMetadataCandidateSearch({
    activeSourceId,
    activeSourceSupportsCandidates,
    onBookApplied: (book) => {
      updatePayloadBook(book);
      removeSelectedBookFileIds([book.bookFileId]);
    },
  });
  const metadataEditor = useMetadataEditor({onBookUpdated: updatePayloadBook});

  useEffect(() => {
    let isCancelled = false;

    async function loadMetadataBooks() {
      setIsLoading(true);

      try {
        const loadedPayload = await libraryGateway.getMetadataBooks();

        if (isCancelled) {
          return;
        }

        setPayload(loadedPayload);
        setSourceId(loadedPayload.sources[0]?.id ?? '');
        await loadRecentMetadataJobs();
        setLoadErrorMessage(null);
      } catch (error) {
        if (!isCancelled) {
          setPayload(metadataBooksFallback);
          setLoadErrorMessage(
            error instanceof Error ? error.message : messages.settings.metadataForm.loadFailed,
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadMetadataBooks();

    return () => {
      isCancelled = true;
    };
  }, [loadRecentMetadataJobs]);

  const selectedVisibleBookFileIds = filteredBooks
    .map((book) => book.bookFileId)
    .filter((bookFileId) => selectedBookFileIds.has(bookFileId));
  const isAllVisibleSelected =
    filteredBooks.length > 0 && selectedVisibleBookFileIds.length === filteredBooks.length;

  function toggleBookSelection(bookFileId: string, selected: boolean) {
    setSelectedBookFileIds((current) => {
      const next = new Set(current);
      selected ? next.add(bookFileId) : next.delete(bookFileId);
      return next;
    });
  }

  function toggleAllVisible(selected: boolean) {
    setSelectedBookFileIds((current) => {
      const next = new Set(current);

      for (const book of filteredBooks) {
        selected ? next.add(book.bookFileId) : next.delete(book.bookFileId);
      }

      return next;
    });
  }

  function updateSelectedShelfId(shelfId: string) {
    setSelectedShelfId(shelfId);
    setSelectedSeriesName('');
  }

  return {
    ...candidates,
    applyCandidate: candidates.applyCandidate,
    clearSelection: () => setSelectedBookFileIds(new Set()),
    closeMetadataEditor: metadataEditor.closeMetadataEditor,
    editErrorMessage: metadataEditor.editErrorMessage,
    editingBook: metadataEditor.editingBook,
    errorMessage: loadErrorMessage ?? jobs.errorMessage,
    filteredBooks,
    getIsBookScraping: (bookFileId: string) =>
      jobs.getIsBookScraping(bookFileId) || candidates.activeBookFileId === bookFileId,
    getResult: (bookFileId: string) =>
      candidates.getResult(bookFileId) ?? jobs.getResult(bookFileId),
    isAllVisibleSelected,
    isLoading,
    isSavingEdit: metadataEditor.isSavingEdit,
    isScraping: jobs.isScraping || candidates.activeBookFileId !== null,
    metadataColumnWidths: metadataColumnSettings.metadataColumnWidths,
    metadataDraft: metadataEditor.metadataDraft,
    openMetadataEditor: metadataEditor.openMetadataEditor,
    query,
    resetMetadataColumns: metadataColumnSettings.resetMetadataColumns,
    resizeMetadataColumn: metadataColumnSettings.resizeMetadataColumn,
    saveMetadataEditor: metadataEditor.saveMetadataEditor,
    scrapeBook: (bookFileId: string) => jobs.scrapeBooks([bookFileId]),
    scrapeSelectedBooks: () => jobs.scrapeBooks([...selectedBookFileIds]),
    selectedBookFileIds,
    selectedCount: selectedBookFileIds.size,
    selectedMetadataColumnIds: metadataColumnSettings.selectedMetadataColumnIds,
    selectedSeriesName,
    selectedShelfId,
    seriesOptions,
    setQuery,
    setSelectedSeriesName,
    setSelectedShelfId: updateSelectedShelfId,
    setSourceId,
    shelfOptions,
    sourceId: activeSourceId,
    sources: payload.sources,
    toggleAllVisible,
    toggleBookSelection,
    toggleMetadataColumn: metadataColumnSettings.toggleMetadataColumn,
    totalBookCount: payload.books.length,
    updateMetadataDraftValue: metadataEditor.updateMetadataDraftValue,
  };
}

export type MetadataManagerViewModel = ReturnType<typeof useMetadataManagerViewModel>;
