import {useEffect, useMemo, useRef, useState} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {
  buildVerticalPageChapterHtml,
  getVerticalPageContentStyle,
} from '@/features/reader/models/readerVerticalPageHtml';
import {
  createVerticalPaginator,
  type VerticalPaginator,
} from '@/features/reader/models/verticalPaginator';

const initialPageWindow = 2;
const paginationFrameBudgetMs = 12;
const paginationFrameDelayMs = 16;

type PendingPagePosition = 'first' | 'last' | 'keep';

interface UseVerticalPaginationInput {
  chapterParagraphs: string[];
  chapterTitle: string;
  frameElement: HTMLDivElement | null;
  pagePosition: PendingPagePosition;
  readerAppearanceSettings: ReaderAppearanceSettings;
}

export function useVerticalPagination({
  chapterParagraphs,
  chapterTitle,
  frameElement,
  pagePosition,
  readerAppearanceSettings,
}: UseVerticalPaginationInput) {
  const [currentPage, setCurrentPage] = useState(0);
  const [isPaginationComplete, setIsPaginationComplete] = useState(true);
  const [isPagePending, setIsPagePending] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const currentPageRef = useRef(0);
  const paginatorRef = useRef<VerticalPaginator | null>(null);
  const pagesRef = useRef<string[]>([]);
  const paginationDoneRef = useRef(true);
  const paginationRunRef = useRef(0);
  const paginationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pagePositionRef = useRef<PendingPagePosition>(pagePosition);
  const chapterHtml = useMemo(
    () => buildVerticalPageChapterHtml(chapterTitle, chapterParagraphs, readerAppearanceSettings),
    [chapterParagraphs, chapterTitle, readerAppearanceSettings],
  );
  const contentStyle = useMemo(
    () => getVerticalPageContentStyle(readerAppearanceSettings),
    [readerAppearanceSettings],
  );

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    pagePositionRef.current = pagePosition;
  }, [pagePosition]);

  useEffect(() => {
    if (!frameElement) {
      resetPagination();
      return;
    }

    pagePositionRef.current = pagePosition;

    const calculatePages = () => {
      const pageWidth = Math.max(1, frameElement.clientWidth);
      const pageHeight = Math.max(1, frameElement.clientHeight);
      const runId = paginationRunRef.current + 1;
      paginationRunRef.current = runId;
      disposePaginator();
      pagesRef.current = [];
      paginationDoneRef.current = false;
      setPages([]);
      setIsPaginationComplete(false);
      setIsPagePending(true);

      const pendingPosition = pagePositionRef.current;
      pagePositionRef.current = 'keep';
      const desiredPage = pendingPosition === 'last'
        ? null
        : pendingPosition === 'first'
          ? 0
          : Math.max(0, currentPageRef.current);

      if (desiredPage !== null) {
        currentPageRef.current = desiredPage;
        setCurrentPage(desiredPage);
      }

      const paginator = createVerticalPaginator(chapterHtml, {
        fontFamily: String(contentStyle.fontFamily),
        fontSize: String(contentStyle.fontSize),
        letterSpacing: String(contentStyle.letterSpacing),
        lineHeight: contentStyle.lineHeight ?? 1.75,
        marginBottom: `${readerAppearanceSettings.verticalMarginBottom}rem`,
        marginLeft: `${readerAppearanceSettings.horizontalMarginLeft}rem`,
        marginRight: `${readerAppearanceSettings.horizontalMarginRight}rem`,
        marginTop: `${readerAppearanceSettings.verticalMarginTop}rem`,
      }, pageWidth, pageHeight);
      paginatorRef.current = paginator;

      let targetApplied = false;

      const completeIfDone = () => {
        if (!paginator.isDone()) {
          return false;
        }

        paginationDoneRef.current = true;
        if (paginatorRef.current === paginator) {
          paginator.dispose();
          paginatorRef.current = null;
        }
        return true;
      };

      const appendNextPage = () => {
        const page = paginator.nextPage();

        if (page === null) {
          completeIfDone();
          return false;
        }

        pagesRef.current.push(page);
        completeIfDone();
        return true;
      };

      const applyTargetIfReady = () => {
        if (targetApplied) {
          return;
        }

        const knownPages = pagesRef.current.length;

        if (desiredPage === null) {
          if (!paginationDoneRef.current) {
            setIsPagePending(true);
            return;
          }

          const lastPage = Math.max(0, knownPages - 1);
          currentPageRef.current = lastPage;
          setCurrentPage(lastPage);
          setIsPagePending(false);
          targetApplied = true;
          return;
        }

        if (knownPages > desiredPage || paginationDoneRef.current) {
          const page = Math.min(desiredPage, Math.max(0, knownPages - 1));
          currentPageRef.current = page;
          setCurrentPage(page);
          setIsPagePending(false);
          targetApplied = true;
        }
      };

      const publishRun = () => {
        if (paginationRunRef.current !== runId) {
          return;
        }

        publishPagination();
        applyTargetIfReady();
      };

      const initialPageCount = desiredPage === null
        ? initialPageWindow
        : desiredPage <= 1
          ? desiredPage + initialPageWindow
          : initialPageWindow;

      while (pagesRef.current.length < initialPageCount && !paginator.isDone()) {
        appendNextPage();
      }

      publishRun();

      const continuePagination = () => {
        if (paginationRunRef.current !== runId || paginationDoneRef.current) {
          return;
        }

        const startedAt = performance.now();
        let didChange = false;

        do {
          didChange = appendNextPage() || didChange;
        } while (!paginationDoneRef.current && performance.now() - startedAt < paginationFrameBudgetMs);

        if (didChange || paginationDoneRef.current) {
          publishRun();
        }

        if (!paginationDoneRef.current && paginationRunRef.current === runId) {
          paginationTimerRef.current = window.setTimeout(continuePagination, paginationFrameDelayMs);
        }
      };

      if (!paginationDoneRef.current) {
        paginationTimerRef.current = window.setTimeout(continuePagination, paginationFrameDelayMs);
      }
    };

    calculatePages();
    const resizeObserver = new ResizeObserver(calculatePages);
    resizeObserver.observe(frameElement);
    const timer = window.setTimeout(calculatePages, 100);

    return () => {
      resizeObserver.disconnect();
      window.clearTimeout(timer);
      paginationRunRef.current += 1;
      disposePaginator();
    };
  }, [chapterHtml, contentStyle, frameElement, pagePosition, readerAppearanceSettings]);

  function ensurePages(pageCount: number) {
    if (pagesRef.current.length >= pageCount) {
      return true;
    }

    const paginator = paginatorRef.current;

    if (!paginator || paginationDoneRef.current) {
      return false;
    }

    let didChange = false;

    while (pagesRef.current.length < pageCount && !paginator.isDone()) {
      const page = paginator.nextPage();

      if (page === null) {
        break;
      }

      pagesRef.current.push(page);
      didChange = true;
    }

    if (paginator.isDone()) {
      paginationDoneRef.current = true;
      if (paginatorRef.current === paginator) {
        paginator.dispose();
        paginatorRef.current = null;
      }
    }

    if (didChange || paginationDoneRef.current) {
      publishPagination();
    }

    return pagesRef.current.length >= pageCount;
  }

  function goToPage(pageIndex: number) {
    if (isPagePending) {
      return false;
    }

    if (pageIndex >= pagesRef.current.length && !ensurePages(pageIndex + 1)) {
      return false;
    }

    const nextPage = Math.min(Math.max(pageIndex, 0), Math.max(pagesRef.current.length - 1, 0));
    currentPageRef.current = nextPage;
    setCurrentPage(nextPage);
    return true;
  }

  function resetPagination() {
    paginationRunRef.current += 1;
    disposePaginator();
    pagesRef.current = [];
    paginationDoneRef.current = true;
    currentPageRef.current = 0;
    setPages([]);
    setCurrentPage(0);
    setIsPaginationComplete(true);
    setIsPagePending(false);
  }

  function publishPagination() {
    setPages([...pagesRef.current]);
    setIsPaginationComplete(paginationDoneRef.current);
  }

  function disposePaginator() {
    if (paginationTimerRef.current !== null) {
      window.clearTimeout(paginationTimerRef.current);
      paginationTimerRef.current = null;
    }

    paginatorRef.current?.dispose();
    paginatorRef.current = null;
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
