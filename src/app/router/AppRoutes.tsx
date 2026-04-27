import {useEffect, useRef, useState, type UIEvent} from 'react';

import {Route, Routes, useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {ApiError} from '@/services/http/apiClient';
import {libraryGateway} from '@/services/library/libraryGateway';
import {messages} from '@/i18n';
import {
  findBookById,
  getAllBooks,
  getAllCollections,
  getAllStandaloneBooks,
  findShelfById,
  getShelfBookCount,
  getShelfCollections,
  getShelfStandaloneBooks,
} from '@/features/library/models/catalogSelectors';
import {selectShelfCover} from '@/features/library/models/coverPresentation';
import {toShelfCard} from '@/features/library/models/shelfPresentation';
import {BookshelfCollectionsView} from '@/features/library/pages/BookshelfCollectionsView';
import {BookDetailView} from '@/features/library/pages/BookDetailView';
import {HomeView} from '@/features/library/pages/HomeView';
import {LibraryView} from '@/features/library/pages/LibraryView';
import {ShelfCollectionDetailView} from '@/features/library/pages/ShelfCollectionDetailView';
import {ShelfDetailView} from '@/features/library/pages/ShelfDetailView';
import {SettingsView} from '@/features/settings/pages/SettingsView';
import type {
  CreateShelfRequest,
  LibraryCatalog,
  ScanShelfResult,
  ShelfCollectionDetail,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {useReaderViewModel} from '@/features/reader/hooks/useReaderViewModel';
import {themeClasses} from '@/theme/tokens';

interface AppRoutesProps {
  activeScanShelfId: string | null;
  catalog: LibraryCatalog;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isScanningShelves: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
}

interface CatalogRouteProps {
  catalog: LibraryCatalog;
}

interface BookRouteState {
  backTo?: string;
}

type PendingReaderScrollTarget =
  | {type: 'bottom'}
  | {type: 'fragment'; fragmentId: string}
  | {type: 'top'};

export function AppRoutes({
  activeScanShelfId,
  catalog,
  isCreatingShelf,
  isDeletingShelf,
  isScanningShelves,
  isUpdatingShelf,
  onCreateShelf,
  onDeleteShelf,
  onScanShelf,
  onScanShelves,
  onUpdateShelf,
}: AppRoutesProps) {
  return (
    <Routes>
      <Route element={<HomeRoute catalog={catalog} />} path={appRoutes.home} />
      <Route element={<BookshelfCollectionsRoute catalog={catalog} />} path={appRoutes.bookshelfCollections} />
      <Route element={<LibraryRoute catalog={catalog} />} path={appRoutes.library} />
      <Route
        element={
          <SettingsView
            activeScanShelfId={activeScanShelfId}
            isCreatingShelf={isCreatingShelf}
            isDeletingShelf={isDeletingShelf}
            isScanningShelves={isScanningShelves}
            isUpdatingShelf={isUpdatingShelf}
            onCreateShelf={onCreateShelf}
            onDeleteShelf={onDeleteShelf}
            onScanShelf={onScanShelf}
            onScanShelves={onScanShelves}
            onUpdateShelf={onUpdateShelf}
            shelfBooksByShelfId={catalog.shelfBooksByShelfId}
            shelves={catalog.shelves}
          />
        }
        path={appRoutes.settings}
      />
      <Route element={<ShelfRoute catalog={catalog} />} path="/shelf/:shelfId" />
      <Route element={<ShelfCollectionRoute catalog={catalog} />} path="/shelf/:shelfId/collection/:collectionId" />
      <Route element={<BookRoute catalog={catalog} />} path="/book/:bookId" />
      <Route element={<ReaderRoute catalog={catalog} />} path="/read/:bookId" />
      <Route element={<NotFoundRoute />} path="*" />
    </Routes>
  );
}

function HomeRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const shelves = catalog.shelves.map((shelf) => toCatalogShelfCard(catalog, shelf.id));

  return (
    <HomeView
      currentlyReading={catalog.currentlyReading}
      onContinueReading={(book) => navigate(appRoutes.reader(book.id))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigate(appRoutes.shelf(shelfId))}
      onViewAllShelves={() =>
        navigateWithBackTarget(navigate, appRoutes.bookshelfCollections, `${location.pathname}${location.search}`)
      }
      recentlyAdded={catalog.recentlyAdded}
      shelves={shelves}
    />
  );
}

function BookshelfCollectionsRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const shelves = catalog.shelves.map((shelf) => toCatalogShelfCard(catalog, shelf.id));

  return (
    <BookshelfCollectionsView
      onBack={() => navigate(getBackTarget(location.state, appRoutes.home))}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigateWithBackTarget(navigate, appRoutes.shelf(shelfId), appRoutes.bookshelfCollections)}
      shelves={shelves}
    />
  );
}

function LibraryRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <LibraryView
      books={getAllStandaloneBooks(catalog)}
      collections={getAllCollections(catalog)}
      onOpenBook={(bookId) => navigateToBook(navigate, bookId, location)}
      onOpenCollection={(shelfId, collectionId) =>
        navigateWithBackTarget(navigate, appRoutes.shelfCollection(shelfId, collectionId), appRoutes.library)
      }
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
    />
  );
}

function ShelfRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {shelfId = ''} = useParams();
  const shelf = findShelfById(catalog, shelfId);

  if (!shelf) {
    return <NotFoundRoute />;
  }

  return (
    <ShelfDetailView
      collections={getShelfCollections(catalog, shelfId)}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.home))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onOpenCollection={(collection) =>
        navigateWithBackTarget(
          navigate,
          appRoutes.shelfCollection(shelfId, collection.id),
          `${location.pathname}${location.search}`,
        )
      }
      shelf={shelf}
      standaloneBooks={getShelfStandaloneBooks(catalog, shelfId)}
      totalBookCount={getShelfBookCount(catalog, shelfId)}
    />
  );
}

function ShelfCollectionRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {collectionId = '', shelfId = ''} = useParams();
  const shelf = findShelfById(catalog, shelfId);
  const [collection, setCollection] = useState<ShelfCollectionDetail | null>(() =>
    libraryGateway.peekShelfCollectionDetail(shelfId, collectionId),
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => libraryGateway.peekShelfCollectionDetail(shelfId, collectionId) === null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!shelf) {
      return;
    }

    const cachedCollection = retryKey === 0
      ? libraryGateway.peekShelfCollectionDetail(shelfId, collectionId)
      : null;

    if (cachedCollection) {
      setCollection(cachedCollection);
      setError(null);
      setIsLoading(false);
      setIsNotFound(false);
      return;
    }

    let isCancelled = false;

    async function loadCollectionDetail() {
      setCollection(null);
      setError(null);
      setIsLoading(true);
      setIsNotFound(false);

      try {
        const detail = await libraryGateway.getShelfCollectionDetail(shelfId, collectionId, {
          force: retryKey > 0,
        });

        if (!isCancelled) {
          setCollection(detail);
        }
      } catch (loadError) {
        if (isCancelled) {
          return;
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          setIsNotFound(true);
          return;
        }

        setError(getErrorMessage(loadError));
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadCollectionDetail();

    return () => {
      isCancelled = true;
    };
  }, [collectionId, retryKey, shelf, shelfId]);

  if (!shelf || isNotFound) {
    return <NotFoundRoute />;
  }

  if (isLoading) {
    return (
      <div className={`rounded-2xl p-10 text-center ${themeClasses.panel}`}>
        <p className={themeClasses.textSecondary}>{messages.common.loading}</p>
      </div>
    );
  }

  if (error || !collection) {
    return (
      <div className={`space-y-4 rounded-2xl p-10 text-center ${themeClasses.panel}`}>
        <p className={themeClasses.textSecondary}>{error ?? messages.common.notFound}</p>
        <div className="flex justify-center gap-3">
          <button
            className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.secondaryButton}`}
            onClick={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelf.id)))}
            type="button"
          >
            {messages.shelf.backToShelf}
          </button>
          <button
            className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
            onClick={() => setRetryKey((current) => current + 1)}
            type="button"
          >
            {messages.common.retry}
          </button>
        </div>
      </div>
    );
  }

  return (
    <ShelfCollectionDetailView
      collection={collection}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelf.id)))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      shelf={shelf}
    />
  );
}

function BookRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const book = findBookById(catalog, bookId);
  const backTo = getBackTarget(location.state, appRoutes.home);

  if (!book) {
    return <NotFoundRoute />;
  }

  return (
    <BookDetailView
      book={book}
      onBack={() => navigate(backTo, {replace: true})}
      onStartReading={() =>
        navigate(appRoutes.reader(book.id), {
          state: {
            backTo,
          } satisfies BookRouteState,
        })}
      volumes={catalog.bookVolumes}
    />
  );
}

function ReaderRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const book = findBookById(catalog, bookId);
  const backTo = getBackTarget(location.state, appRoutes.home);
  const [showReaderUI, setShowReaderUI] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pendingReaderScrollTarget, setPendingReaderScrollTarget] = useState<PendingReaderScrollTarget | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);
  const readerInactivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reader = useReaderViewModel({
    bookId,
    enabled: book !== undefined,
  });

  useEffect(() => {
    scheduleReaderUiHide();

    return () => {
      if (readerInactivityTimeoutRef.current) {
        clearTimeout(readerInactivityTimeoutRef.current);
        readerInactivityTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingReaderScrollTarget || reader.isReaderLoading) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    if (pendingReaderScrollTarget.type === 'top') {
      readerElement.scrollTo({top: 0});
      setPendingReaderScrollTarget(null);
      return;
    }

    if (pendingReaderScrollTarget.type === 'fragment') {
      const targetElement = readerElement.querySelector<HTMLElement>(
        `#${escapeCssIdentifier(pendingReaderScrollTarget.fragmentId)}`,
      );

      if (!targetElement) {
        setPendingReaderScrollTarget(null);
        return;
      }

      const readerRect = readerElement.getBoundingClientRect();
      const targetRect = targetElement.getBoundingClientRect();
      const nextTop = readerElement.scrollTop + (targetRect.top - readerRect.top) - 24;

      readerElement.scrollTo({
        top: Math.max(nextTop, 0),
        behavior: 'smooth',
      });
      setPendingReaderScrollTarget(null);
      return;
    }

    let isCancelled = false;

    const scrollToBottom = () => {
      readerElement.scrollTo({top: readerElement.scrollHeight});
    };

    const animationFrameId = requestAnimationFrame(scrollToBottom);
    const incompleteImages = (Array.from(readerElement.querySelectorAll('img')) as HTMLImageElement[])
      .filter((imageElement) => !imageElement.complete);

    if (incompleteImages.length === 0) {
      scrollToBottom();
      setPendingReaderScrollTarget(null);
      return () => cancelAnimationFrame(animationFrameId);
    }

    let settledImageCount = 0;
    const onImageSettled = () => {
      if (isCancelled) {
        return;
      }

      settledImageCount += 1;
      scrollToBottom();

      if (settledImageCount >= incompleteImages.length) {
        setPendingReaderScrollTarget(null);
      }
    };

    for (const imageElement of incompleteImages) {
      imageElement.addEventListener('load', onImageSettled);
      imageElement.addEventListener('error', onImageSettled);
    }

    const fallbackTimeoutId = window.setTimeout(() => {
      if (isCancelled) {
        return;
      }

      scrollToBottom();
      setPendingReaderScrollTarget(null);
    }, 1500);

    return () => {
      isCancelled = true;
      cancelAnimationFrame(animationFrameId);
      window.clearTimeout(fallbackTimeoutId);

      for (const imageElement of incompleteImages) {
        imageElement.removeEventListener('load', onImageSettled);
        imageElement.removeEventListener('error', onImageSettled);
      }
    };
  }, [pendingReaderScrollTarget, reader.isReaderLoading, reader.readerData]);

  if (!book) {
    return <NotFoundRoute />;
  }

  const handleReaderScroll = (event: UIEvent<HTMLDivElement>) => {
    resetReaderUiHideTimer();
    const currentScrollY = event.currentTarget.scrollTop;

    if (currentScrollY > scrollRef.current + 20) {
      hideReaderUI();
      scrollRef.current = currentScrollY;
      return;
    }

    if (currentScrollY < scrollRef.current - 20) {
      scrollRef.current = currentScrollY;
    }
  };

  const closeReader = () => {
    navigate(appRoutes.book(book.id), {
      state: {
        backTo,
      } satisfies BookRouteState,
    });
  };

  const clearReaderUiHideTimer = () => {
    if (readerInactivityTimeoutRef.current) {
      clearTimeout(readerInactivityTimeoutRef.current);
      readerInactivityTimeoutRef.current = null;
    }
  };

  const hideReaderUI = () => {
    clearReaderUiHideTimer();
    setShowReaderUI(false);
  };

  const resetReaderUiHideTimer = () => {
    clearReaderUiHideTimer();

    scheduleReaderUiHide();
  };

  function scheduleReaderUiHide() {
    readerInactivityTimeoutRef.current = setTimeout(() => {
      setShowReaderUI(false);
    }, 2000);
  }

  const chapters = reader.readerData?.chapters.map((chapter) => ({
    id: chapter.id,
    isActive: chapter.id === reader.readerData.selectedChapterId,
    title: chapter.title,
  })) ?? [];
  const activeChapterIndex = reader.readerData
    ? reader.readerData.chapters.findIndex((chapter) => chapter.id === reader.readerData.selectedChapterId)
    : -1;
  const previousChapterId = activeChapterIndex > 0 ? reader.readerData?.chapters[activeChapterIndex - 1]?.id ?? null : null;
  const nextChapterId = activeChapterIndex >= 0 && reader.readerData && activeChapterIndex < reader.readerData.chapters.length - 1
    ? reader.readerData.chapters[activeChapterIndex + 1]?.id ?? null
    : null;

  return (
    <ReaderOverlay
      activeBook={book}
      chapterParagraphs={reader.readerData?.chapterParagraphs ?? []}
      chapterTitle={reader.readerData?.selectedChapterTitle ?? messages.reader.chapterTitleFallback}
      chapters={chapters}
      error={reader.readerError}
      isOpen
      isLoading={reader.isReaderLoading}
      isNextChapterAvailable={nextChapterId !== null}
      isPreviousChapterAvailable={previousChapterId !== null}
      isSettingsOpen={isSettingsOpen}
      isTocOpen={isTocOpen}
      onCloseReader={closeReader}
      onCloseSettings={() => setIsSettingsOpen(false)}
      onCloseToc={() => setIsTocOpen(false)}
      onNextChapter={() => {
        if (!nextChapterId) {
          return;
        }

        setPendingReaderScrollTarget({type: 'top'});
        hideReaderUI();
        reader.goToChapter(nextChapterId);
      }}
      onOpenSettings={() => setIsSettingsOpen(true)}
      onOpenToc={() => setIsTocOpen(true)}
      onPreviousChapter={() => {
        if (!previousChapterId) {
          return;
        }

        setPendingReaderScrollTarget({type: 'bottom'});
        hideReaderUI();
        reader.goToChapter(previousChapterId);
      }}
      onReaderActivity={resetReaderUiHideTimer}
      onReaderLinkClick={({chapterId, fragmentId}) => {
        if (chapterId === reader.readerData?.selectedChapterId) {
          if (fragmentId) {
            setPendingReaderScrollTarget({type: 'fragment', fragmentId});
          } else {
            setPendingReaderScrollTarget(null);
          }
          resetReaderUiHideTimer();
          return;
        }

        setPendingReaderScrollTarget(fragmentId ? {type: 'fragment', fragmentId} : {type: 'top'});
        hideReaderUI();
        reader.goToChapter(chapterId);
      }}
      onReaderScroll={handleReaderScroll}
      onRetry={reader.retryReader}
      onSelectChapter={(chapterId) => {
        setIsTocOpen(false);
        setPendingReaderScrollTarget({type: 'top'});
        hideReaderUI();
        reader.goToChapter(chapterId);
      }}
      onShowReaderUI={() => {
        setShowReaderUI((current) => {
          const next = !current;

          if (next) {
            resetReaderUiHideTimer();
          } else {
            clearReaderUiHideTimer();
          }

          return next;
        });
      }}
      readerRef={readerRef}
      showReaderUI={showReaderUI}
    />
  );
}

function NotFoundRoute() {
  return (
    <div className={`rounded-2xl p-10 text-center ${themeClasses.panel}`}>
      <h1 className="text-2xl font-bold text-fg-primary">404</h1>
      <p className={`mt-3 ${themeClasses.textSecondary}`}>{messages.common.notFound}</p>
    </div>
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Request failed.';
}

function toCatalogShelfCard(catalog: LibraryCatalog, shelfId: string) {
  const shelf = findShelfById(catalog, shelfId);

  if (!shelf) {
    throw new Error(`Shelf not found for card mapping: ${shelfId}`);
  }

  return toShelfCard(
    shelf,
    getShelfBookCount(catalog, shelf.id),
    selectShelfCover(catalog.shelfBooksByShelfId[shelf.id] ?? []),
  );
}

function navigateToBook(
  navigate: ReturnType<typeof useNavigate>,
  bookId: string,
  location: ReturnType<typeof useLocation>,
) {
  navigateWithBackTarget(navigate, appRoutes.book(bookId), `${location.pathname}${location.search}`);
}

function navigateWithBackTarget(
  navigate: ReturnType<typeof useNavigate>,
  to: string,
  backTo: string,
) {
  navigate(to, {
    state: {
      backTo,
    } satisfies BookRouteState,
  });
}

function getBackTarget(state: unknown, fallback: string) {
  if (typeof state === 'object' && state !== null && 'backTo' in state && typeof state.backTo === 'string' && state.backTo) {
    return state.backTo;
  }

  return fallback;
}

function escapeCssIdentifier(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`);
}
