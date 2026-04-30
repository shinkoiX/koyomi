import {useEffect, useMemo, useState} from 'react';

import type {
  BookMetadataSnapshot,
  MetadataScrapeCandidate,
  MetadataBookItem,
  MetadataBooksPayload,
  MetadataScrapeResult,
  MetadataScrapeSourceId,
} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const metadataBooksFallback: MetadataBooksPayload = {
  books: [],
  sources: [{id: 'file-metadata', name: 'File metadata'}],
};
const metadataColumnStorageKey = 'koyomi.metadataManager.selectedColumns';
const metadataColumnWidthStorageKey = 'koyomi.metadataManager.columnWidths';
const defaultMetadataColumnIds: MetadataColumnId[] = ['title', 'author', 'publisher', 'publishedAt', 'isbn'];
const metadataFileColumnId = 'file';
const defaultMetadataColumnWidths: Record<string, number> = {
  [metadataFileColumnId]: 256,
  title: 224,
  author: 224,
  publisher: 224,
  publishedAt: 192,
  isbn: 192,
  language: 160,
  subjects: 240,
  description: 320,
};

export type MetadataColumnId =
  | 'title'
  | 'author'
  | 'publisher'
  | 'publishedAt'
  | 'isbn'
  | 'language'
  | 'subjects'
  | 'description';

export const metadataColumnDefinitions: Array<{id: MetadataColumnId; label: string}> = [
  {id: 'title', label: messages.settings.metadataForm.columnTitle},
  {id: 'author', label: messages.settings.metadataForm.columnAuthor},
  {id: 'publisher', label: messages.settings.metadataForm.columnPublisher},
  {id: 'publishedAt', label: messages.settings.metadataForm.columnPublishedAt},
  {id: 'isbn', label: messages.settings.metadataForm.columnIsbn},
  {id: 'language', label: messages.settings.metadataForm.columnLanguage},
  {id: 'subjects', label: messages.settings.metadataForm.columnSubjects},
  {id: 'description', label: messages.settings.metadataForm.columnDescription},
];

export function useMetadataManagerViewModel() {
  const [payload, setPayload] = useState<MetadataBooksPayload>(metadataBooksFallback);
  const [selectedBookFileIds, setSelectedBookFileIds] = useState<Set<string>>(() => new Set());
  const [activeBookFileIds, setActiveBookFileIds] = useState<Set<string>>(() => new Set());
  const [resultsByBookFileId, setResultsByBookFileId] = useState<Record<string, MetadataScrapeResult>>({});
  const [query, setQuery] = useState('');
  const [selectedShelfId, setSelectedShelfId] = useState('');
  const [selectedSeriesName, setSelectedSeriesName] = useState('');
  const [selectedMetadataColumnIds, setSelectedMetadataColumnIds] = useState<MetadataColumnId[]>(loadSelectedMetadataColumnIds);
  const [metadataColumnWidths, setMetadataColumnWidths] = useState<Record<string, number>>(loadMetadataColumnWidths);
  const [editingBook, setEditingBook] = useState<MetadataBookItem | null>(null);
  const [metadataDraft, setMetadataDraft] = useState<BookMetadataSnapshot>(() => buildEmptyMetadataDraft());
  const [editErrorMessage, setEditErrorMessage] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [candidateBook, setCandidateBook] = useState<MetadataBookItem | null>(null);
  const [candidateDraft, setCandidateDraft] = useState({author: '', isbn: '', title: ''});
  const [metadataCandidates, setMetadataCandidates] = useState<MetadataScrapeCandidate[]>([]);
  const [candidateErrorMessage, setCandidateErrorMessage] = useState<string | null>(null);
  const [isSearchingCandidates, setIsSearchingCandidates] = useState(false);
  const [isApplyingCandidate, setIsApplyingCandidate] = useState(false);
  const [sourceId, setSourceId] = useState<MetadataScrapeSourceId>('file-metadata');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
        setSourceId(loadedPayload.sources[0]?.id ?? 'file-metadata');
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

  const filteredBooks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return payload.books.filter((book) => {
      if (selectedShelfId && book.shelfId !== selectedShelfId) {
        return false;
      }

      if (selectedSeriesName && getSeriesFilterValue(book.seriesName) !== selectedSeriesName) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const haystack = [
        book.fileName,
        book.storedPath,
        book.shelfName,
        book.seriesName,
        book.currentMetadata.title,
        book.currentMetadata.author,
        book.currentMetadata.isbn,
      ].join(' ').toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [payload.books, query, selectedSeriesName, selectedShelfId]);

  const shelfOptions = useMemo(() => {
    const shelvesById = new Map<string, string>();

    for (const book of payload.books) {
      shelvesById.set(book.shelfId, book.shelfName);
    }

    return [...shelvesById.entries()]
      .map(([id, name]) => ({id, name}))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [payload.books]);

  const seriesOptions = useMemo(() => {
    const seriesNames = new Set<string>();

    for (const book of payload.books) {
      if (selectedShelfId && book.shelfId !== selectedShelfId) {
        continue;
      }

      seriesNames.add(getSeriesFilterValue(book.seriesName));
    }

    return [...seriesNames]
      .map((value) => ({
        label: value === standaloneSeriesFilterValue ? messages.settings.metadataForm.standaloneSeries : value,
        value,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
  }, [payload.books, selectedShelfId]);

  const selectedVisibleBookFileIds = filteredBooks
    .map((book) => book.bookFileId)
    .filter((bookFileId) => selectedBookFileIds.has(bookFileId));
  const isAllVisibleSelected = filteredBooks.length > 0 && selectedVisibleBookFileIds.length === filteredBooks.length;
  const isScraping = activeBookFileIds.size > 0;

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
    if (sourceId !== 'file-metadata') {
      const book = payload.books.find((candidate) => candidate.bookFileId === bookFileId);

      if (book) {
        openCandidateSearch(book);
        return;
      }
    }

    await scrapeBooks([bookFileId]);
  }

  async function scrapeSelectedBooks() {
    await scrapeBooks([...selectedBookFileIds]);
  }

  async function scrapeBooks(bookFileIds: string[]) {
    if (bookFileIds.length === 0) {
      return;
    }

    setActiveBookFileIds(new Set(bookFileIds));
    setErrorMessage(null);

    try {
      const response = await libraryGateway.scrapeMetadata({bookFileIds, sourceId});
      const nextResultsByBookFileId = Object.fromEntries(
        response.results.map((result) => [result.bookFileId, result]),
      );

      setResultsByBookFileId((current) => ({...current, ...nextResultsByBookFileId}));

      const refreshedPayload = await libraryGateway.getMetadataBooks();
      setPayload(refreshedPayload);
      setSelectedBookFileIds((current) => {
        const next = new Set(current);

        for (const result of response.results) {
          if (result.status === 'applied') {
            next.delete(result.bookFileId);
          }
        }

        return next;
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.scrapeFailed);
    } finally {
      setActiveBookFileIds(new Set());
    }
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
    if (!targetBook || sourceId === 'file-metadata') {
      return;
    }

    setIsSearchingCandidates(true);
    setActiveBookFileIds(new Set([targetBook.bookFileId]));
    setCandidateErrorMessage(null);

    try {
      const response = await libraryGateway.searchMetadataCandidates({
        author: targetDraft.author,
        bookFileId: targetBook.bookFileId,
        isbn: targetDraft.isbn,
        sourceId,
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
      setActiveBookFileIds(new Set());
    }
  }

  async function applyCandidate(candidate: MetadataScrapeCandidate) {
    if (!candidateBook || sourceId === 'file-metadata') {
      return;
    }

    setIsApplyingCandidate(true);
    setActiveBookFileIds(new Set([candidateBook.bookFileId]));
    setCandidateErrorMessage(null);

    try {
      const updatedBook = await libraryGateway.applyMetadataCandidate(candidateBook.bookFileId, {
        candidate,
        sourceId,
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
      setActiveBookFileIds(new Set());
    }
  }

  function toggleMetadataColumn(columnId: MetadataColumnId, selected: boolean) {
    setSelectedMetadataColumnIds((current) => {
      const next = selected
        ? [...current, columnId]
        : current.filter((currentColumnId) => currentColumnId !== columnId);
      const normalizedNext = normalizeMetadataColumnIds(next);

      if (normalizedNext.length === 0) {
        return current;
      }

      saveSelectedMetadataColumnIds(normalizedNext);
      return normalizedNext;
    });
  }

  function resetMetadataColumns() {
    saveSelectedMetadataColumnIds(defaultMetadataColumnIds);
    setSelectedMetadataColumnIds(defaultMetadataColumnIds);
  }

  function resizeMetadataColumn(columnId: string, width: number) {
    setMetadataColumnWidths((current) => {
      const next = {
        ...current,
        [columnId]: normalizeMetadataColumnWidth(width),
      };

      saveMetadataColumnWidths(next);
      return next;
    });
  }

  function openMetadataEditor(book: MetadataBookItem) {
    setEditingBook(book);
    setMetadataDraft({
      ...book.currentMetadata,
      subjects: [...book.currentMetadata.subjects],
    });
    setEditErrorMessage(null);
  }

  function closeMetadataEditor() {
    if (isSavingEdit) {
      return;
    }

    setEditingBook(null);
    setMetadataDraft(buildEmptyMetadataDraft());
    setEditErrorMessage(null);
  }

  function updateMetadataDraftValue(key: keyof BookMetadataSnapshot, value: string) {
    setMetadataDraft((current) => ({
      ...current,
      [key]: key === 'subjects'
        ? value.split(',').map((subject) => subject.trim()).filter((subject) => subject.length > 0)
        : value,
    }));
    setEditErrorMessage(null);
  }

  async function saveMetadataEditor() {
    if (!editingBook) {
      return;
    }

    setIsSavingEdit(true);
    setEditErrorMessage(null);

    try {
      const updatedBook = await libraryGateway.updateMetadataBook(editingBook.bookFileId, metadataDraft);

      setPayload((current) => ({
        ...current,
        books: current.books.map((book) => (
          book.bookFileId === updatedBook.bookFileId ? updatedBook : book
        )),
      }));
      setEditingBook(null);
      setMetadataDraft(buildEmptyMetadataDraft());
    } catch (error) {
      setEditErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.saveFailed);
    } finally {
      setIsSavingEdit(false);
    }
  }

  return {
    closeMetadataEditor,
    applyCandidate,
    candidateBook,
    candidateDraft,
    candidateErrorMessage,
    editErrorMessage,
    editingBook,
    errorMessage,
    filteredBooks,
    getIsBookScraping,
    getResult,
    isAllVisibleSelected,
    isLoading,
    isSavingEdit,
    isApplyingCandidate,
    isScraping,
    isSearchingCandidates,
    metadataColumnWidths,
    metadataCandidates,
    metadataDraft,
    openMetadataEditor,
    query,
    resetMetadataColumns,
    resizeMetadataColumn,
    scrapeBook,
    searchCandidates,
    scrapeSelectedBooks,
    selectedBookFileIds,
    selectedCount: selectedBookFileIds.size,
    selectedMetadataColumnIds,
    selectedSeriesName,
    selectedShelfId,
    setQuery,
    setSelectedSeriesName,
    setSelectedShelfId: updateSelectedShelfId,
    setSourceId,
    saveMetadataEditor,
    sourceId,
    sources: payload.sources,
    seriesOptions,
    shelfOptions,
    toggleMetadataColumn,
    closeCandidateSearch,
    updateCandidateDraftValue,
    updateMetadataDraftValue,
    toggleAllVisible,
    toggleBookSelection,
  };
}

export function formatMetadataTitle(book: MetadataBookItem) {
  return book.currentMetadata.title || messages.settings.metadataForm.emptyValue;
}

export function formatMetadataSeriesName(book: MetadataBookItem) {
  return book.seriesName || messages.settings.metadataForm.standaloneSeries;
}

const standaloneSeriesFilterValue = '__standalone__';

function getSeriesFilterValue(seriesName: string) {
  return seriesName || standaloneSeriesFilterValue;
}

function stripFileExtension(fileName: string) {
  return fileName.replace(/\.[^.]+$/, '');
}

export function getMetadataColumnValue(metadata: BookMetadataSnapshot, columnId: MetadataColumnId) {
  if (columnId === 'subjects') {
    return metadata.subjects.join(', ');
  }

  return metadata[columnId] || '';
}

export function getDefaultMetadataColumnWidth(columnId: string) {
  return defaultMetadataColumnWidths[columnId] ?? 224;
}

export function getMetadataFileColumnId() {
  return metadataFileColumnId;
}

function loadSelectedMetadataColumnIds() {
  if (typeof window === 'undefined') {
    return defaultMetadataColumnIds;
  }

  try {
    const storedValue = window.localStorage.getItem(metadataColumnStorageKey);

    if (!storedValue) {
      return defaultMetadataColumnIds;
    }

    return normalizeMetadataColumnIds(JSON.parse(storedValue));
  } catch {
    return defaultMetadataColumnIds;
  }
}

function saveSelectedMetadataColumnIds(columnIds: MetadataColumnId[]) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(metadataColumnStorageKey, JSON.stringify(columnIds));
}

function loadMetadataColumnWidths() {
  if (typeof window === 'undefined') {
    return defaultMetadataColumnWidths;
  }

  try {
    const storedValue = window.localStorage.getItem(metadataColumnWidthStorageKey);

    if (!storedValue) {
      return defaultMetadataColumnWidths;
    }

    return normalizeMetadataColumnWidths(JSON.parse(storedValue));
  } catch {
    return defaultMetadataColumnWidths;
  }
}

function saveMetadataColumnWidths(widths: Record<string, number>) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(metadataColumnWidthStorageKey, JSON.stringify(widths));
}

function normalizeMetadataColumnIds(value: unknown) {
  const knownColumnIds = new Set(metadataColumnDefinitions.map((definition) => definition.id));
  const selectedColumnIds = Array.isArray(value)
    ? value.filter((columnId): columnId is MetadataColumnId => (
      typeof columnId === 'string' && knownColumnIds.has(columnId as MetadataColumnId)
    ))
    : defaultMetadataColumnIds;
  const uniqueColumnIds = [...new Set(selectedColumnIds)];
  const orderedColumnIds = metadataColumnDefinitions
    .map((definition) => definition.id)
    .filter((columnId) => uniqueColumnIds.includes(columnId));

  return orderedColumnIds.length > 0 ? orderedColumnIds : defaultMetadataColumnIds;
}

function normalizeMetadataColumnWidths(value: unknown) {
  const widths: Record<string, number> = {...defaultMetadataColumnWidths};

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return widths;
  }

  for (const [columnId, width] of Object.entries(value)) {
    if (columnId in defaultMetadataColumnWidths && typeof width === 'number') {
      widths[columnId] = normalizeMetadataColumnWidth(width);
    }
  }

  return widths;
}

function normalizeMetadataColumnWidth(width: number) {
  return Math.min(Math.max(Math.round(width), 140), 520);
}

function buildEmptyMetadataDraft(): BookMetadataSnapshot {
  return {
    author: '',
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    language: '',
    publishedAt: '',
    publisher: '',
    subjects: [],
    title: '',
  };
}
