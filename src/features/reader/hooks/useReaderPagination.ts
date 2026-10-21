import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {useReaderFontRevision} from '@/features/reader/hooks/useReaderFontRevision';
import type {CachedChapterEntry} from '@/features/reader/models/readerChapterCache';
import {
  createReaderPageLayoutCache,
  type ReaderPageLayoutChapter,
  type ReaderPageLayoutInput,
  type ReaderPageLayoutPriority,
  type ReaderPageLayoutSnapshot,
} from '@/features/reader/models/readerPageLayoutCache';
import type {
  ReaderPageFlow,
  ReaderPagePosition,
} from '@/features/reader/models/readerPageFlow';

const initialPageWindow = 2;

interface UseReaderPaginationInput {
  bookId: string;
  chapterCacheVersion: number;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
  flow: ReaderPageFlow;
  frameElement: HTMLDivElement | null;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  nextChapterId: string | null;
  pagePosition: ReaderPagePosition;
  paginationPriority?: ReaderPageLayoutPriority;
  previousChapterId: string | null;
  readerAppearanceSettings: ReaderAppearanceSettings;
}

interface PageFrameSize {
  height: number;
  width: number;
}

interface GoToPageOptions {
  ignorePending?: boolean;
}

export function useReaderPagination({
  bookId,
  chapterCacheVersion,
  chapterId,
  chapterParagraphs,
  chapterTitle,
  flow,
  frameElement,
  getCachedChapterEntry,
  nextChapterId,
  pagePosition,
  paginationPriority = 'normal',
  previousChapterId,
  readerAppearanceSettings,
}: UseReaderPaginationInput) {
  const fontRevision = useReaderFontRevision();
  const [currentPage, setCurrentPage] = useState(0);
  const [frameSize, setFrameSize] = useState<PageFrameSize | null>(null);
  const [isPaginationComplete, setIsPaginationComplete] = useState(true);
  const [isPagePending, setIsPagePending] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const activeChapterIdRef = useRef(chapterId);
  const activeInputRef = useRef<ReaderPageLayoutInput | null>(null);
  const cacheRef = useRef(createReaderPageLayoutCache());
  const currentPageRef = useRef(0);
  const pagePositionRef = useRef<ReaderPagePosition>(pagePosition);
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
    flow,
    frameSize,
    readerAppearanceSettings,
    fontRevision,
  ), [currentChapter, flow, fontRevision, frameSize, readerAppearanceSettings]);
  const previousInput = useMemo(() => createLayoutInput(
    previousChapter,
    flow,
    frameSize,
    readerAppearanceSettings,
    fontRevision,
  ), [flow, fontRevision, frameSize, previousChapter, readerAppearanceSettings]);
  const nextInput = useMemo(() => createLayoutInput(
    nextChapter,
    flow,
    frameSize,
    readerAppearanceSettings,
    fontRevision,
  ), [flow, fontRevision, frameSize, nextChapter, readerAppearanceSettings]);

  useEffect(() => {
    if (!currentInput) {
      resetPagination();
      return;
    }

    activeInputRef.current = currentInput;
    const activeSnapshot = cacheRef.current.ensure(currentInput, {
      minimumPageCount: getMinimumPageCount(pagePositionRef.current, currentPageRef.current),
      onChange: publishRevision,
      priority: paginationPriority,
    });

    publishActiveSnapshot(activeSnapshot);
    precomputeAdjacentLayouts(previousInput, nextInput, publishRevision);
    trimLayoutCache(currentInput, previousInput, nextInput);
  }, [
    currentInput,
    nextInput,
    pagePosition,
    paginationPriority,
    previousInput,
    publishRevision,
    revision,
  ]);

  useEffect(() => () => {
    cacheRef.current.dispose();
  }, []);

  function ensurePageSnapshot(pageCount: number, priority: ReaderPageLayoutPriority = 'normal') {
    const activeInput = activeInputRef.current;

    if (!activeInput) {
      return null;
    }

    const snapshot = cacheRef.current.ensure(activeInput, {
      minimumPageCount: pageCount,
      onChange: publishRevision,
      priority,
    });
    publishActiveSnapshot(snapshot);
    return snapshot;
  }

  function ensurePages(pageCount: number, priority: ReaderPageLayoutPriority = 'normal') {
    const snapshot = ensurePageSnapshot(pageCount, priority);

    return snapshot !== null && snapshot.pages.length >= pageCount;
  }

  function goToPage(pageIndex: number, options: GoToPageOptions = {}) {
    if (isPagePending && !options.ignorePending) {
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

  function publishActiveSnapshot(snapshot: ReaderPageLayoutSnapshot) {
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
    previousInput: ReaderPageLayoutInput | null,
    nextInput: ReaderPageLayoutInput | null,
    onChange: () => void,
  ) {
    if (previousInput) {
      cacheRef.current.ensure(previousInput, {
        onChange,
        priority: 'preload',
      });
    }

    if (nextInput) {
      cacheRef.current.ensure(nextInput, {
        onChange,
        priority: 'preload',
      });
    }
  }

  function trimLayoutCache(
    currentInput: ReaderPageLayoutInput,
    previousInput: ReaderPageLayoutInput | null,
    nextInput: ReaderPageLayoutInput | null,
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
): ReaderPageLayoutChapter | null {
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
  chapter: ReaderPageLayoutChapter | null,
  flow: ReaderPageFlow,
  frameSize: PageFrameSize | null,
  readerAppearanceSettings: ReaderAppearanceSettings,
  fontRevision: number,
): ReaderPageLayoutInput | null {
  if (!chapter || !frameSize) {
    return null;
  }

  return {
    chapter,
    flow,
    fontRevision,
    pageHeight: frameSize.height,
    pageWidth: frameSize.width,
    readerAppearanceSettings,
  };
}

function getMinimumPageCount(pagePosition: ReaderPagePosition, currentPage: number) {
  if (pagePosition === 'last') {
    return 0;
  }

  return pagePosition === 'first'
    ? initialPageWindow
    : Math.max(currentPage + 1, initialPageWindow);
}
