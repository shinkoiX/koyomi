import {useEffect} from 'react';

import {AnimatePresence} from 'motion/react';

import {appConfig} from '@/app/config';
import {AppHeader} from '@/components/shared/AppHeader';
import {messages} from '@/i18n';
import {useLibraryCatalog} from '@/features/library/hooks/useLibraryCatalog';
import {useLibraryViewModel} from '@/features/library/hooks/useLibraryViewModel';
import {BookDetailView} from '@/features/library/pages/BookDetailView';
import {HomeView} from '@/features/library/pages/HomeView';
import {ShelfDetailView} from '@/features/library/pages/ShelfDetailView';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {themeClasses} from '@/theme/tokens';

export default function App() {
  const {catalog, isLoading} = useLibraryCatalog();
  const {actions, refs, state} = useLibraryViewModel();

  useEffect(() => {
    document.title = appConfig.appName;
  }, []);

  if (isLoading || !catalog) {
    return (
      <div className={themeClasses.appShell}>
        <AppHeader onHomeClick={actions.goHome} />
        <main className={themeClasses.pageContainer}>
          <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center text-fg-secondary shadow-sm">
            {messages.common.loading}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={themeClasses.appShell}>
      <AppHeader onHomeClick={actions.goHome} />

      <main className={themeClasses.pageContainer}>
        <AnimatePresence mode="wait">
          {state.activeView === 'book' && state.activeBook ? (
            <BookDetailView
              key="book-detail"
              book={state.activeBook}
              onBack={actions.closeBook}
              onStartReading={() => actions.startReading()}
              volumes={catalog.bookVolumes}
            />
          ) : state.activeView === 'shelf' && state.activeShelf ? (
            <ShelfDetailView
              key="shelf-detail"
              books={catalog.shelfBooks}
              onBack={actions.closeShelf}
              onOpenBook={actions.openBook}
              shelf={state.activeShelf}
            />
          ) : (
            <HomeView
              key="home"
              currentlyReading={catalog.currentlyReading}
              onContinueReading={actions.startReading}
              onOpenBook={actions.openBook}
              onOpenShelf={actions.openShelf}
              recentlyAdded={catalog.recentlyAdded}
              shelves={catalog.shelves}
            />
          )}
        </AnimatePresence>
      </main>

      <ReaderOverlay
        activeBook={state.activeBook ?? catalog.currentlyReading}
        chapterParagraphs={catalog.mockChapter}
        chapters={catalog.mockToc}
        isOpen={state.isReading}
        isSettingsOpen={state.isSettingsOpen}
        isTocOpen={state.isTocOpen}
        onCloseReader={actions.closeReader}
        onCloseSettings={actions.closeSettings}
        onCloseToc={actions.closeToc}
        onOpenSettings={actions.openSettings}
        onOpenToc={actions.openToc}
        onReaderScroll={actions.handleReaderScroll}
        onSelectChapter={() => {
          actions.closeToc();
          actions.scrollReaderToTop();
        }}
        onToggleReaderUI={actions.toggleReaderUI}
        readerRef={refs.readerRef}
        showReaderUI={state.showReaderUI}
      />
    </div>
  );
}
