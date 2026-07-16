import {useState} from 'react';

import type {
  MetadataBookItem,
  MetadataScrapeCandidate,
  MetadataScrapeResult,
  MetadataScrapeSourceId,
} from '@/features/library/models/types';
import {stripFileExtension} from '@/features/settings/models/metadataManagerState';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const emptyCandidateDraft = {author: '', isbn: '', title: ''};

export function useMetadataCandidateSearch({
  activeSourceId,
  activeSourceSupportsCandidates,
  onBookApplied,
}: {
  activeSourceId: MetadataScrapeSourceId;
  activeSourceSupportsCandidates: boolean;
  onBookApplied: (book: MetadataBookItem) => void;
}) {
  const [candidateBook, setCandidateBook] = useState<MetadataBookItem | null>(null);
  const [candidateDraft, setCandidateDraft] = useState(emptyCandidateDraft);
  const [metadataCandidates, setMetadataCandidates] = useState<MetadataScrapeCandidate[]>([]);
  const [candidateErrorMessage, setCandidateErrorMessage] = useState<string | null>(null);
  const [isSearchingCandidates, setIsSearchingCandidates] = useState(false);
  const [isApplyingCandidate, setIsApplyingCandidate] = useState(false);
  const [activeBookFileId, setActiveBookFileId] = useState<string | null>(null);
  const [resultsByBookFileId, setResultsByBookFileId] = useState<Record<string, MetadataScrapeResult>>({});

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
    setCandidateDraft((current) => ({...current, [key]: value}));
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
    setActiveBookFileId(targetBook.bookFileId);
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
      setCandidateErrorMessage(
        error instanceof Error
          ? error.message
          : messages.settings.metadataForm.candidateSearchFailed,
      );
    } finally {
      setIsSearchingCandidates(false);
      setActiveBookFileId(null);
    }
  }

  async function applyCandidate(candidate: MetadataScrapeCandidate) {
    if (!candidateBook || !activeSourceSupportsCandidates) {
      return;
    }

    const targetBook = candidateBook;
    setIsApplyingCandidate(true);
    setActiveBookFileId(targetBook.bookFileId);
    setCandidateErrorMessage(null);

    try {
      const updatedBook = await libraryGateway.applyMetadataCandidate(targetBook.bookFileId, {
        candidate,
        sourceId: activeSourceId,
      });

      setResultsByBookFileId((current) => ({
        ...current,
        [updatedBook.bookFileId]: {
          bookFileId: updatedBook.bookFileId,
          bookId: updatedBook.bookId,
          previousMetadata: targetBook.currentMetadata,
          scrapedMetadata: updatedBook.currentMetadata,
          status: 'applied',
        },
      }));
      onBookApplied(updatedBook);
      setCandidateBook(null);
      setMetadataCandidates([]);
    } catch (error) {
      setCandidateErrorMessage(
        error instanceof Error
          ? error.message
          : messages.settings.metadataForm.applyCandidateFailed,
      );
    } finally {
      setIsApplyingCandidate(false);
      setActiveBookFileId(null);
    }
  }

  return {
    activeBookFileId,
    applyCandidate,
    candidateBook,
    candidateDraft,
    candidateErrorMessage,
    closeCandidateSearch,
    getResult: (bookFileId: string) => resultsByBookFileId[bookFileId] ?? null,
    isApplyingCandidate,
    isSearchingCandidates,
    metadataCandidates,
    openCandidateSearch,
    searchCandidates,
    updateCandidateDraftValue,
  };
}
