import {useRef, useState, type UIEvent} from 'react';

import {Route, Routes, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {messages} from '@/i18n';
import {getShelfBookCount, getShelfBooks, findBookById, findShelfById} from '@/features/library/models/catalogSelectors';
import {toShelfCard} from '@/features/library/models/shelfPresentation';
import {BookDetailView} from '@/features/library/pages/BookDetailView';
import {HomeView} from '@/features/library/pages/HomeView';
import {ShelfDetailView} from '@/features/library/pages/ShelfDetailView';
import {SettingsView} from '@/features/settings/pages/SettingsView';
import type {CreateShelfRequest, LibraryCatalog, UpdateShelfRequest} from '@/features/library/models/types';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {themeClasses} from '@/theme/tokens';

interface AppRoutesProps {
  catalog: LibraryCatalog;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
}

interface CatalogRouteProps {
  catalog: LibraryCatalog;
}

export function AppRoutes({
  catalog,
  isCreatingShelf,
  isDeletingShelf,
  isUpdatingShelf,
  onCreateShelf,
  onDeleteShelf,
  onUpdateShelf,
}: AppRoutesProps) {
  return (
    <Routes>
      <Route element={<HomeRoute catalog={catalog} />} path={appRoutes.home} />
      <Route
        element={
          <SettingsView
            isCreatingShelf={isCreatingShelf}
            isDeletingShelf={isDeletingShelf}
            isUpdatingShelf={isUpdatingShelf}
            onCreateShelf={onCreateShelf}
            onDeleteShelf={onDeleteShelf}
            onUpdateShelf={onUpdateShelf}
            shelfBooksByShelfId={catalog.shelfBooksByShelfId}
            shelves={catalog.shelves}
          />
        }
        path={appRoutes.settings}
      />
      <Route element={<ShelfRoute catalog={catalog} />} path="/shelf/:shelfId" />
      <Route element={<BookRoute catalog={catalog} />} path="/book/:bookId" />
      <Route element={<ReaderRoute catalog={catalog} />} path="/read/:bookId" />
      <Route element={<NotFoundRoute />} path="*" />
    </Routes>
  );
}

function HomeRoute({catalog}: CatalogRouteProps) {
  const navigate = useNavigate();
  const shelves = catalog.shelves.map((shelf) => toShelfCard(shelf, getShelfBookCount(catalog, shelf.id)));

  return (
    <HomeView
      currentlyReading={catalog.currentlyReading}
      onContinueReading={(book) => navigate(appRoutes.reader(book.id))}
      onOpenBook={(book) => navigate(appRoutes.book(book.id))}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigate(appRoutes.shelf(shelfId))}
      recentlyAdded={catalog.recentlyAdded}
      shelves={shelves}
    />
  );
}

function ShelfRoute({catalog}: CatalogRouteProps) {
  const navigate = useNavigate();
  const {shelfId = ''} = useParams();
  const shelf = findShelfById(catalog, shelfId);

  if (!shelf) {
    return <NotFoundRoute />;
  }

  return (
    <ShelfDetailView
      books={getShelfBooks(catalog, shelfId)}
      onBack={() => navigate(appRoutes.home)}
      onOpenBook={(book) => navigate(appRoutes.book(book.id))}
      shelf={shelf}
    />
  );
}

function BookRoute({catalog}: CatalogRouteProps) {
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const book = findBookById(catalog, bookId);

  if (!book) {
    return <NotFoundRoute />;
  }

  return (
    <BookDetailView
      book={book}
      onBack={() => navigate(appRoutes.home)}
      onStartReading={() => navigate(appRoutes.reader(book.id))}
      volumes={catalog.bookVolumes}
    />
  );
}

function ReaderRoute({catalog}: CatalogRouteProps) {
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const book = findBookById(catalog, bookId);
  const [showReaderUI, setShowReaderUI] = useState(true);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const readerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);

  if (!book) {
    return <NotFoundRoute />;
  }

  const handleReaderScroll = (event: UIEvent<HTMLDivElement>) => {
    const currentScrollY = event.currentTarget.scrollTop;

    if (currentScrollY > scrollRef.current + 20) {
      setShowReaderUI(false);
      scrollRef.current = currentScrollY;
      return;
    }

    if (currentScrollY < scrollRef.current - 20) {
      setShowReaderUI(true);
      scrollRef.current = currentScrollY;
    }
  };

  const closeReader = () => {
    navigate(appRoutes.book(book.id));
  };

  const scrollReaderToTop = () => {
    readerRef.current?.scrollTo({top: 0, behavior: 'smooth'});
  };

  return (
    <ReaderOverlay
      activeBook={book}
      chapterParagraphs={catalog.mockChapter}
      chapters={catalog.mockToc}
      isOpen
      isSettingsOpen={isSettingsOpen}
      isTocOpen={isTocOpen}
      onCloseReader={closeReader}
      onCloseSettings={() => setIsSettingsOpen(false)}
      onCloseToc={() => setIsTocOpen(false)}
      onOpenSettings={() => setIsSettingsOpen(true)}
      onOpenToc={() => setIsTocOpen(true)}
      onReaderScroll={handleReaderScroll}
      onSelectChapter={() => {
        setIsTocOpen(false);
        scrollReaderToTop();
      }}
      onToggleReaderUI={() => setShowReaderUI((current) => !current)}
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
