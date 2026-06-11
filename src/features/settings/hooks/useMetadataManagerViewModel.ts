import {useEffect, useState} from 'react';

import type {
  MetadataScrapeCandidate,
  MetadataBookItem,
  MetadataBooksPayload,
  MetadataScrapeJob,
  MetadataScrapeResult,
  MetadataScrapeSourceId,
} from '@/features/library/models/types';
import {useMetadataBookFilters} from '@/features/settings/hooks/useMetadataBookFilters';
import {useMetadataColumnSettings} from '@/features/settings/hooks/useMetadataColumnSettings';
import {useMetadataEditor} from '@/features/settings/hooks/useMetadataEditor';
import {
  areSetsEqual,
  stripFileExtension,
  toMetadataScrapeResult,
} from '@/features/settings/models/metadataManagerState';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export {
  formatMetadataSeriesName,
} from '@/features/settings/hooks/useMetadataBookFilters';
export {
  getDefaultMetadataColumnWidth,
  getMetadataColumnValue,
  getMetadataFileColumnId,
  metadataColumnDefinitions,
} from '@/features/settings/models/metadataColumns';

const metadataBooksFallback: MetadataBooksPayload = {
  books: [],
  sources: [],
};

export function useMetadataManagerViewModel() {
  const [payload, setPayload] = useState<MetadataBooksPayload>(metadataBooksFallback);
  const [selectedBookFileIds, setSelectedBookFileIds] = useState<Set<string>>(() => new Set());
  const [activeBookFileIds, setActiveBookFileIds] = useState<Set<string>>(() => new Set());
  const [activeJobIds, setActiveJobIds] = useState<Set<string>>(() => new Set());
  const [resultsByBookFileId, setResultsByBookFileId] = useState<Record<string, MetadataScrapeResult>>({});
  const [query, setQuery] = useState('');
  const [selectedShelfId, setSelectedShelfId] = useState('');
  const [selectedSeriesName, setSelectedSeriesName] = useState('');
  const metadataColumnSettings = useMetadataColumnSettings();
  const [candidateBook, setCandidateBook] = useState<MetadataBookItem | null>(null);
  const [candidateDraft, setCandidateDraft] = useState({author: '', isbn: '', title: ''});
  const [metadataCandidates, setMetadataCandidates] = useState<MetadataScrapeCandidate[]>([]);
  const [candidateErrorMessage, setCandidateErrorMessage] = useState<string | null>(null);
  const [isSearchingCandidates, setIsSearchingCandidates] = useState(false);
  const [isApplyingCandidate, setIsApplyingCandidate] = useState(false);
  const [sourceId, setSourceId] = useState<MetadataScrapeSourceId>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const {
    filteredBooks,
    seriesOptions,
    shelfOptions,
  } = useMetadataBookFilters({
    payload,
    query,
    selectedSeriesName,
    selectedShelfId,
  });
  const metadataEditor = useMetadataEditor({
    onBookUpdated: (updatedBook) => {
      setPayload((current) => ({
        ...current,
        books: current.books.map((book) => (
          book.bookFileId === updatedBook.bookFileId ? updatedBook : book
        )),
      }));
    },
  });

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
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setPayload(metadataBooksFallback);
        setErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.loadFailed);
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
  }, []);

  useEffect(() => {
    if (activeJobIds.size === 0) {
      return;
    }

    let isCancelled = false;
    const intervalId = window.setInterval(() => {
      void pollMetadataJobs();
    }, 2000);

    void pollMetadataJobs();

    async function pollMetadataJobs() {
      const jobIds = [...activeJobIds];
      let shouldRefreshBooks = false;

      try {
        const responses = await Promise.all(jobIds.map((jobId) => libraryGateway.getMetadataJob(jobId)));

        if (isCancelled) {
          return;
        }

        for (const response of responses) {
          ingestMetadataJob(response.job);
          shouldRefreshBooks ||= response.job.status === 'completed';
        }

        if (shouldRefreshBooks) {
          setPayload(await libraryGateway.getMetadataBooks());
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.scrapeFailed);
        }
      }
    }

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeJobIds]);

  const selectedVisibleBookFileIds = filteredBooks
    .map((book) => book.bookFileId)
    .filter((bookFileId) => selectedBookFileIds.has(bookFileId));
  const isAllVisibleSelected = filteredBooks.length > 0 && selectedVisibleBookFileIds.length === filteredBooks.length;
  const isScraping = activeBookFileIds.size > 0;
  const activeSource = payload.sources.find((source) => source.id === sourceId) ?? payload.sources[0] ?? null;
  const activeSourceId = activeSource?.id ?? '';
  const activeSourceSupportsCandidates = activeSource?.supportsCandidates === true;

  function toggleBookSelection(bookFileId: string, selected: boolean) {
    setSelectedBookFileIds((current) => {
      const next = new Set(current);

      if (selected) {
        next.add(bookFileId);
      } else {
        next.delete(bookFileId);
      }

      return next;
    });
  }

  function updateSelectedShelfId(shelfId: string) {
    setSelectedShelfId(shelfId);
    setSelectedSeriesName('');
  }

  function toggleAllVisible(selected: boolean) {
    setSelectedBookFileIds((current) => {
      const next = new Set(current);

      for (const book of filteredBooks) {
        if (selected) {
          next.add(book.bookFileId);
        } else {
          next.delete(book.bookFileId);
        }
      }

      return next;
    });
  }

  async function scrapeBook(bookFileId: string) {
    await scrapeBooks([bookFileId]);
  }

  async function scrapeSelectedBooks() {
    await scrapeBooks([...selectedBookFileIds]);
  }

  async function scrapeBooks(bookFileIds: string[]) {
    if (bookFileIds.length === 0 || !activeSourceId) {
      return;
    }

    setActiveBookFileIds((current) => new Set([...current, ...bookFileIds]));
    setErrorMessage(null);

    try {
      const response = await libraryGateway.scrapeMetadata({bookFileIds, sourceId: activeSourceId});
      ingestMetadataJob(response.job);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.scrapeFailed);
      setActiveBookFileIds((current) => {
        const next = new Set(current);

        for (const bookFileId of bookFileIds) {
          next.delete(bookFileId);
        }

        return next;
      });
    }
  }

  async function loadRecentMetadataJobs() {
    const jobsPayload = await libraryGateway.getMetadataJobs();
    const responses = await Promise.all(jobsPayload.jobs.map((job) => libraryGateway.getMetadataJob(job.id)));

    for (const response of responses) {
      ingestMetadataJob(response.job);
    }
  }

  function ingestMetadataJob(job: MetadataScrapeJob) {
    const finishedResults = job.items
      .map(toMetadataScrapeResult)
      .filter((result): result is MetadataScrapeResult => result !== null);

    if (finishedResults.length > 0) {
      setResultsByBookFileId((current) => ({
        ...current,
        ...Object.fromEntries(finishedResults.map((result) => [result.bookFileId, result])),
      }));
    }

    setActiveBookFileIds((current) => {
      const next = new Set(current);

      for (const item of job.items) {
        next.delete(item.bookFileId);
      }

      for (const item of job.items) {
        if (item.status === 'pending' || item.status === 'running') {
          next.add(item.bookFileId);
        }
      }

      return areSetsEqual(current, next) ? current : next;
    });

    setActiveJobIds((current) => {
      const next = new Set(current);

      if (job.status === 'completed') {
        next.delete(job.id);
      } else {
        next.add(job.id);
      }

      return areSetsEqual(current, next) ? current : next;
    });

    setSelectedBookFileIds((current) => {
      const next = new Set(current);

      for (const result of finishedResults) {
        if (result.status === 'applied') {
          next.delete(result.bookFileId);
        }
      }

      return next;
    });
  }

  function getResult(bookFileId: string) {
    return resultsByBookFileId[bookFileId] ?? null;
  }

  function getIsBookScraping(bookFileId: string) {
    return activeBookFileIds.has(bookFileId);
  }

  function openCandidateSearch(book: MetadataBookItem) {
    const nextDraft = {
      author: book.currentMetadata.author,
      isbn: book.currentMetadata.isbn,
      title: book.currentMetadata.title || stripFileExtension(book.fileName),
    };

    setCandidateBook(book);
    setCandidateDraft(nextDraft);
    setMetadataCandidates([]);
    setCandidateErrorMessage(null);
    void searchCandidates(book, nextDraft);
  }

  function closeCandidateSearch() {
    if (isSearchingCandidates || isApplyingCandidate) {
      return;
    }

    setCandidateBook(null);
    setMetadataCandidates([]);
    setCandidateErrorMessage(null);
  }

  function updateCandidateDraftValue(key: 'author' | 'isbn' | 'title', value: string) {
    setCandidateDraft((current) => ({
      ...current,
      [key]: value,
    }));
    setCandidateErrorMessage(null);
  }

  async function searchCandidates(
    targetBook = candidateBook,
    targetDraft = candidateDraft,
  ) {
    if (!targetBook || !activeSourceSupportsCandidates) {
      return;
    }

    setIsSearchingCandidates(true);
    setActiveBookFileIds((current) => new Set([...current, targetBook.bookFileId]));
    setCandidateErrorMessage(null);

    try {
      const response = await libraryGateway.searchMetadataCandidates({
        author: targetDraft.author,
        bookFileId: targetBook.bookFileId,
        isbn: targetDraft.isbn,
        sourceId: activeSourceId,
        title: targetDraft.title,
      });

      setMetadataCandidates(response.candidates);
      if (response.candidates.length === 0) {
        setCandidateErrorMessage(messages.settings.metadataForm.noCandidates);
      }
    } catch (error) {
      setCandidateErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.candidateSearchFailed);
    } finally {
      setIsSearchingCandidates(false);
      setActiveBookFileIds((current) => {
        const next = new Set(current);

        next.delete(targetBook.bookFileId);
        return next;
      });
    }
  }

  async function applyCandidate(candidate: MetadataScrapeCandidate) {
    if (!candidateBook || !activeSourceSupportsCandidates) {
      return;
    }

    setIsApplyingCandidate(true);
    setActiveBookFileIds((current) => new Set([...current, candidateBook.bookFileId]));
    setCandidateErrorMessage(null);

    try {
      const updatedBook = await libraryGateway.applyMetadataCandidate(candidateBook.bookFileId, {
        candidate,
        sourceId: activeSourceId,
      });

      setPayload((current) => ({
        ...current,
        books: current.books.map((book) => (
          book.bookFileId === updatedBook.bookFileId ? updatedBook : book
        )),
      }));
      setResultsByBookFileId((current) => ({
        ...current,
        [updatedBook.bookFileId]: {
          bookFileId: updatedBook.bookFileId,
          bookId: updatedBook.bookId,
          previousMetadata: candidateBook.currentMetadata,
          scrapedMetadata: updatedBook.currentMetadata,
          status: 'applied',
        },
      }));
      setSelectedBookFileIds((current) => {
        const next = new Set(current);

        next.delete(updatedBook.bookFileId);
        return next;
      });
      setCandidateBook(null);
      setMetadataCandidates([]);
    } catch (error) {
      setCandidateErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.applyCandidateFailed);
    } finally {
      setIsApplyingCandidate(false);
      setActiveBookFileIds((current) => {
        const next = new Set(current);

        next.delete(candidateBook.bookFileId);
        return next;
      });
    }
  }

  return {
    closeMetadataEditor: metadataEditor.closeMetadataEditor,
    applyCandidate,
    candidateBook,
    candidateDraft,
    candidateErrorMessage,
    editErrorMessage: metadataEditor.editErrorMessage,
    editingBook: metadataEditor.editingBook,
    errorMessage,
    filteredBooks,
    getIsBookScraping,
    getResult,
    isAllVisibleSelected,
    isLoading,
    isSavingEdit: metadataEditor.isSavingEdit,
    isApplyingCandidate,
    isScraping,
    isSearchingCandidates,
    metadataColumnWidths: metadataColumnSettings.metadataColumnWidths,
    metadataCandidates,
    metadataDraft: metadataEditor.metadataDraft,
    openMetadataEditor: metadataEditor.openMetadataEditor,
    query,
    resetMetadataColumns: metadataColumnSettings.resetMetadataColumns,
    resizeMetadataColumn: metadataColumnSettings.resizeMetadataColumn,
    scrapeBook,
    searchCandidates,
    scrapeSelectedBooks,
    selectedBookFileIds,
    selectedCount: selectedBookFileIds.size,
    selectedMetadataColumnIds: metadataColumnSettings.selectedMetadataColumnIds,
    selectedSeriesName,
    selectedShelfId,
    setQuery,
    setSelectedSeriesName,
    setSelectedShelfId: updateSelectedShelfId,
    setSourceId,
    saveMetadataEditor: metadataEditor.saveMetadataEditor,
    sourceId: activeSourceId,
    sources: payload.sources,
    seriesOptions,
    shelfOptions,
    toggleMetadataColumn: metadataColumnSettings.toggleMetadataColumn,
    closeCandidateSearch,
    updateCandidateDraftValue,
    updateMetadataDraftValue: metadataEditor.updateMetadataDraftValue,
    toggleAllVisible,
    toggleBookSelection,
  };
}
