import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import type {CachedChapterEntry} from '@/features/reader/models/readerChapterCache';
import {
  createReaderVerticalLayoutCache,
  type ReaderVerticalLayoutChapter,
  type ReaderVerticalLayoutInput,
  type ReaderVerticalLayoutSnapshot,
} from '@/features/reader/models/readerVerticalLayoutCache';

const initialPageWindow = 2;

type PendingPagePosition = 'first' | 'last' | 'keep';

interface UseVerticalPaginationInput {
  bookId: string;
  chapterCacheVersion: number;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
  frameElement: HTMLDivElement | null;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  nextChapterId: string | null;
  pagePosition: PendingPagePosition;
  previousChapterId: string | null;
  readerAppearanceSettings: ReaderAppearanceSettings;
}

interface PageFrameSize {
  height: number;
  width: number;
}

export function useVerticalPagination({
  bookId,
  chapterCacheVersion,
  chapterId,
  chapterParagraphs,
  chapterTitle,
  frameElement,
  getCachedChapterEntry,
  nextChapterId,
  pagePosition,
  previousChapterId,
  readerAppearanceSettings,
}: UseVerticalPaginationInput) {
  const [currentPage, setCurrentPage] = useState(0);
  const [frameSize, setFrameSize] = useState<PageFrameSize | null>(null);
  const [isPaginationComplete, setIsPaginationComplete] = useState(true);
  const [isPagePending, setIsPagePending] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const activeChapterIdRef = useRef(chapterId);
  const activeInputRef = useRef<ReaderVerticalLayoutInput | null>(null);
  const cacheRef = useRef(createReaderVerticalLayoutCache());
  const currentPageRef = useRef(0);
  const pagePositionRef = useRef<PendingPagePosition>(pagePosition);
  const publishRevision = useCallback(() => setRevision((current) => current + 1), []);
  const currentChapter = useMemo(() => ({
    bookId,
    chapterId,
    chapterParagraphs,
    chapterTitle,
  }), [bookId, chapterId, chapterParagraphs, chapterTitle]);
  const previousChapter = useMemo(() => getAdjacentChapter(
    bookId,
    previousChapterId,
    getCachedChapterEntry,
  ), [bookId, chapterCacheVersion, getCachedChapterEntry, previousChapterId]);
  const nextChapter = useMemo(() => getAdjacentChapter(
    bookId,
    nextChapterId,
    getCachedChapterEntry,
  ), [bookId, chapterCacheVersion, getCachedChapterEntry, nextChapterId]);

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    if (activeChapterIdRef.current !== chapterId) {
      activeChapterIdRef.current = chapterId;
      pagePositionRef.current = pagePosition;
      return;
    }

    if (pagePosition !== 'keep') {
      pagePositionRef.current = pagePosition;
    }
  }, [chapterId, pagePosition]);

  useEffect(() => {
    if (!frameElement) {
      setFrameSize(null);
      return;
    }

    const publishFrameSize = () => {
      const nextSize = {
        height: Math.max(1, frameElement.clientHeight),
        width: Math.max(1, frameElement.clientWidth),
      };
      setFrameSize((currentSize) => (
        currentSize?.height === nextSize.height && currentSize.width === nextSize.width
          ? currentSize
          : nextSize
      ));
    };
    const resizeObserver = new ResizeObserver(publishFrameSize);
    const frameId = window.requestAnimationFrame(publishFrameSize);
    const timer = window.setTimeout(publishFrameSize, 100);
    resizeObserver.observe(frameElement);

    return () => {
      resizeObserver.disconnect();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timer);
    };
  }, [frameElement]);

  const currentInput = useMemo(() => createLayoutInput(
    currentChapter,
    frameSize,
    readerAppearanceSettings,
  ), [currentChapter, frameSize, readerAppearanceSettings]);
  const previousInput = useMemo(() => createLayoutInput(
    previousChapter,
    frameSize,
    readerAppearanceSettings,
  ), [previousChapter, frameSize, readerAppearanceSettings]);
  const nextInput = useMemo(() => createLayoutInput(
    nextChapter,
    frameSize,
    readerAppearanceSettings,
  ), [nextChapter, frameSize, readerAppearanceSettings]);

  useEffect(() => {
    if (!currentInput) {
      resetPagination();
      return;
    }

    activeInputRef.current = currentInput;
    const activeSnapshot = cacheRef.current.ensure(currentInput, {
      minimumPageCount: getMinimumPageCount(pagePositionRef.current, currentPageRef.current),
      onChange: publishRevision,
    });

    publishActiveSnapshot(activeSnapshot);
    precomputeAdjacentLayouts(previousInput, nextInput, publishRevision);
    trimLayoutCache(currentInput, previousInput, nextInput);
  }, [
    currentInput,
    nextInput,
    pagePosition,
    previousInput,
    publishRevision,
    revision,
  ]);

  useEffect(() => () => {
    cacheRef.current.dispose();
  }, []);

  function ensurePageSnapshot(pageCount: number) {
    const activeInput = activeInputRef.current;

    if (!activeInput) {
      return null;
    }

    const snapshot = cacheRef.current.ensure(activeInput, {
      minimumPageCount: pageCount,
      onChange: publishRevision,
    });
    publishActiveSnapshot(snapshot);
    return snapshot;
  }

  function ensurePages(pageCount: number) {
    const snapshot = ensurePageSnapshot(pageCount);

    return snapshot !== null && snapshot.pages.length >= pageCount;
  }

  function goToPage(pageIndex: number) {
    if (isPagePending) {
      return false;
    }

    let availablePages = pages;

    if (pageIndex >= availablePages.length) {
      const snapshot = ensurePageSnapshot(pageIndex + 1);

      if (!snapshot || snapshot.pages.length < pageIndex + 1) {
        return false;
      }

      availablePages = snapshot.pages;
    }

    const nextPage = Math.min(Math.max(pageIndex, 0), Math.max(availablePages.length - 1, 0));
    pagePositionRef.current = 'keep';
    currentPageRef.current = nextPage;
    setCurrentPage(nextPage);
    return true;
  }

  function publishActiveSnapshot(snapshot: ReaderVerticalLayoutSnapshot) {
    const targetPosition = pagePositionRef.current;
    setPages(snapshot.pages);
    setIsPaginationComplete(snapshot.isComplete);

    if (targetPosition === 'last') {
      if (!snapshot.isComplete) {
        setIsPagePending(true);
        return;
      }

      const lastPage = Math.max(0, snapshot.pages.length - 1);
      pagePositionRef.current = 'keep';
      currentPageRef.current = lastPage;
      setCurrentPage(lastPage);
      setIsPagePending(false);
      return;
    }

    const desiredPage = targetPosition === 'first' ? 0 : currentPageRef.current;

    if (snapshot.pages.length > desiredPage || snapshot.isComplete) {
      const nextPage = Math.min(desiredPage, Math.max(snapshot.pages.length - 1, 0));
      pagePositionRef.current = 'keep';
      currentPageRef.current = nextPage;
      setCurrentPage(nextPage);
      setIsPagePending(false);
      return;
    }

    setIsPagePending(true);
  }

  function resetPagination() {
    activeInputRef.current = null;
    currentPageRef.current = 0;
    setPages([]);
    setCurrentPage(0);
    setIsPaginationComplete(true);
    setIsPagePending(false);
  }

  function precomputeAdjacentLayouts(
    previousInput: ReaderVerticalLayoutInput | null,
    nextInput: ReaderVerticalLayoutInput | null,
    onChange: () => void,
  ) {
    if (previousInput) {
      cacheRef.current.ensure(previousInput, {onChange});
    }

    if (nextInput) {
      cacheRef.current.ensure(nextInput, {onChange});
    }
  }

  function trimLayoutCache(
    currentInput: ReaderVerticalLayoutInput,
    previousInput: ReaderVerticalLayoutInput | null,
    nextInput: ReaderVerticalLayoutInput | null,
  ) {
    cacheRef.current.trim(new Set([
      cacheRef.current.getKey(currentInput),
      ...(previousInput ? [cacheRef.current.getKey(previousInput)] : []),
      ...(nextInput ? [cacheRef.current.getKey(nextInput)] : []),
    ]));
  }

  return {
    currentPage,
    ensurePages,
    goToPage,
    isPagePending,
    isPaginationComplete,
    pages,
    totalPages: Math.max(1, pages.length),
  };
}

function getAdjacentChapter(
  bookId: string,
  chapterId: string | null,
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null,
): ReaderVerticalLayoutChapter | null {
  if (!chapterId) {
    return null;
  }

  const cachedEntry = getCachedChapterEntry(chapterId);

  if (!cachedEntry) {
    return null;
  }

  return {
    bookId,
    chapterId: cachedEntry.chapterId,
    chapterParagraphs: cachedEntry.payload.chapterParagraphs,
    chapterTitle: cachedEntry.payload.selectedChapterTitle,
  };
}

function createLayoutInput(
  chapter: ReaderVerticalLayoutChapter | null,
  frameSize: PageFrameSize | null,
  readerAppearanceSettings: ReaderAppearanceSettings,
): ReaderVerticalLayoutInput | null {
  if (!chapter || !frameSize) {
    return null;
  }

  return {
    chapter,
    pageHeight: frameSize.height,
    pageWidth: frameSize.width,
    readerAppearanceSettings,
  };
}

function getMinimumPageCount(pagePosition: PendingPagePosition, currentPage: number) {
  if (pagePosition === 'last') {
    return 0;
  }

  return pagePosition === 'first'
    ? initialPageWindow
    : Math.max(currentPage + 1, initialPageWindow);
}
