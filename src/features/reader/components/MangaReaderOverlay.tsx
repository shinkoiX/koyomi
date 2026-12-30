import {useEffect, type RefObject, type UIEvent} from 'react';

import {ArrowLeft, ChevronDown, ChevronUp, List, Settings} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {useStandaloneDisplayMode} from '@/app/pwa/useStandaloneDisplayMode';
import type {
  MangaReaderPage,
  MangaReaderPayload,
  ReaderCacheSettings,
  ReaderVolumeItem,
  SelectableBook,
  TocChapter,
} from '@/features/library/models/types';
import type {
  MangaReaderAppearanceSettingKey,
  MangaReaderAppearanceSettings,
  MangaReaderResolvedPageLayout,
} from '@/features/reader/config/mangaAppearanceSettings';
import {
  getMangaReaderPageStackStyle,
  getMangaReaderSurfaceClassName,
} from '@/features/reader/models/mangaReaderAppearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {messages} from '@/i18n';

import {ReaderContinuationDialog} from './ReaderContinuationDialog';
import {useMangaVolumePrompt} from './useMangaVolumePrompt';
import {MangaReaderPageTurn} from './MangaReaderPageTurn';
import {MangaReaderPageLoadingState} from './MangaReaderPageLoadingState';
import {MangaImageContextMenu} from './MangaImageContextMenu';
import {MangaReaderSettingsSheet} from './MangaReaderSettingsSheet';
import {ReaderPageProgress} from './ReaderPageProgress';
import {ReaderTocDrawer} from './ReaderTocDrawer';
import {exitReaderFullscreen, handleReaderCenterDoubleClick} from './readerFullscreen';
import {useMangaReaderPageImageLoader} from './useMangaReaderPageImageLoader';
import {useMangaImageContextMenu} from './useMangaImageContextMenu';
import {useReaderDesktopSidebar} from './useReaderDesktopSidebar';
import '../reader.css';

interface MangaReaderOverlayProps {
  activeBook: SelectableBook | null;
  chapters: TocChapter[];
  currentPageIndex: number;
  error: string | null;
  hasToc: boolean;
  isLoading: boolean;
  isNextVolumeAvailable: boolean;
  isOpen: boolean;
  isPreviousVolumeAvailable: boolean;
  isSettingsOpen: boolean;
  isTocOpen: boolean;
  onCloseReader: () => void;
  onCloseSettings: () => void;
  onCloseToc: () => void;
  onBookEnd?: () => void;
  onBookStart?: () => void;
  onNextVolume: () => void;
  nextVolumePages: MangaReaderPage[];
  onOpenSettings: () => void;
  onOpenToc: () => void;
  onPageImageLoad: (pageIndex: number) => void;
  onPreviousVolume: () => void;
  previousVolumePages: MangaReaderPage[];
  onReaderActivity: () => void;
  onReaderScroll: (event: UIEvent<HTMLDivElement>) => void;
  onResetMangaReaderAppearanceSettings: () => void;
  onRetry: () => void;
  onSelectChapter: (chapterId: string) => void;
  onSelectPage: (pageIndex: number) => void;
  onSelectVolume: (volumeId: string) => void;
  onShowReaderUI: () => void;
  onUpdateMangaReaderAppearanceScope: (scope: ReaderAppearanceScope) => void;
  onUpdateMangaReaderAppearanceSetting: <K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) => void;
  readerAppearanceEditorSettings: MangaReaderAppearanceSettings;
  readerAppearanceScope: ReaderAppearanceScope;
  readerAppearanceSettings: MangaReaderAppearanceSettings;
  readerCacheSettings: ReaderCacheSettings;
  readerData: MangaReaderPayload | null;
  readerRef: RefObject<HTMLDivElement | null>;
  resolvedPageLayout: MangaReaderResolvedPageLayout;
  showReaderUI: boolean;
  volumes: ReaderVolumeItem[];
}

export function MangaReaderOverlay({
  activeBook,
  chapters,
  currentPageIndex,
  error,
  hasToc,
  isLoading,
  isNextVolumeAvailable,
  isOpen,
  isPreviousVolumeAvailable,
  isSettingsOpen,
  isTocOpen,
  onCloseReader,
  onCloseSettings,
  onCloseToc,
  onBookEnd,
  onBookStart,
  onNextVolume,
  nextVolumePages,
  onOpenSettings,
  onOpenToc,
  onPageImageLoad,
  onPreviousVolume,
  previousVolumePages,
  onReaderActivity,
  onReaderScroll,
  onResetMangaReaderAppearanceSettings,
  onRetry,
  onSelectChapter,
  onSelectPage,
  onSelectVolume,
  onShowReaderUI,
  onUpdateMangaReaderAppearanceScope,
  onUpdateMangaReaderAppearanceSetting,
  readerAppearanceEditorSettings,
  readerAppearanceScope,
  readerAppearanceSettings,
  readerCacheSettings,
  readerData,
  readerRef,
  resolvedPageLayout,
  showReaderUI,
  volumes,
}: MangaReaderOverlayProps) {
  const isStandaloneDisplayMode = useStandaloneDisplayMode();
  const volumePrompt = useMangaVolumePrompt(readerData, onNextVolume, onPreviousVolume);
  const readerTitle = readerData?.title ?? activeBook?.title ?? messages.header.brand;
  const directoryLabel = !hasToc && volumes.length > 1
    ? messages.reader.volumes
    : messages.reader.tableOfContents;
  const pageCount = readerData?.pages.length ?? 0;
  const isPageTurnMode = readerAppearanceSettings.readingMode === 'pageTurn';
  const {
    desktopSidebarState,
    handleReaderMouseLeave,
    handleReaderMouseMove,
  } = useReaderDesktopSidebar(showReaderUI, onReaderActivity);
  const mangaImageContextMenu = useMangaImageContextMenu({
    bookId: readerData?.bookId,
    doublePageIncludesCover: readerAppearanceSettings.doublePageIncludesCover,
    isEnabled: isOpen && readerData !== null,
    onReaderActivity,
    pageLayout: resolvedPageLayout,
    pageTurnDirection: readerAppearanceSettings.pageTurnDirection,
    readerRef,
    volumeId: readerData?.selectedVolumeId,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const readerElement = readerRef.current;

    return () => {
      exitReaderFullscreen(readerElement);
    };
  }, [isOpen, readerRef]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="manga-reader-view"
          ref={readerRef}
          animate={{opacity: 1, y: 0}}
          className={`reader-viewport fixed inset-0 z-[100] text-fg-primary ${
            isPageTurnMode ? 'overflow-hidden' : 'overflow-auto overscroll-y-none'
          } ${
            getMangaReaderSurfaceClassName(readerAppearanceSettings.backgroundColor)
          }`}
          exit={{opacity: 0, y: '100%'}}
          initial={{opacity: 0, y: '100%'}}
          onMouseLeave={handleReaderMouseLeave}
          onMouseMove={handleReaderMouseMove}
          onScroll={onReaderScroll}
          onTouchStart={onReaderActivity}
          transition={{type: 'spring', damping: 25, stiffness: 200}}
        >
          <AnimatePresence>
            {showReaderUI && (
              <motion.div
                animate={{y: 0}}
                className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between border-b border-border-subtle bg-surface/95 px-6 py-4 shadow-sm backdrop-blur-sm md:hidden"
                exit={{y: '-100%'}}
                initial={{y: '-100%'}}
                transition={{duration: 0.2}}
              >
                <button
                  className="shrink-0 rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                  onClick={onCloseReader}
                  type="button"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <div className="min-w-0 flex-1 px-4 text-center">
                  <div className="reader-mobile-book-title text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                    {readerTitle}
                  </div>
                  <div className="reader-mobile-chapter-title mt-0.5 text-sm font-bold text-fg-primary">
                    {readerData?.selectedVolumeTitle ?? messages.reader.chapterTitleFallback}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    className="rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                    aria-label={directoryLabel}
                    onClick={onOpenToc}
                    type="button"
                  >
                    <List className="h-5 w-5" />
                  </button>
                  <button
                    className="rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                    onClick={onOpenSettings}
                    type="button"
                  >
                    <Settings className="h-5 w-5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            animate={{opacity: 1}}
            className="pointer-events-none fixed inset-y-0 right-0 z-50 hidden items-end pb-24 md:flex"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            transition={{duration: 0.2}}
          >
            <div className="relative flex h-full items-end">
              <div className={`relative flex flex-col gap-3 py-4 transition-all duration-300 ease-out ${
                desktopSidebarState === 'full'
                  ? 'pointer-events-auto -translate-x-4 opacity-100'
                  : desktopSidebarState === 'peek'
                    ? 'pointer-events-auto translate-x-[calc(100%-20px)] opacity-75'
                    : 'pointer-events-none translate-x-full opacity-0'
              }`}>
                {[
                  {label: messages.common.back, icon: ArrowLeft, action: onCloseReader},
                  {label: messages.reader.mangaReadingSettings, icon: Settings, action: onOpenSettings},
                  {label: directoryLabel, icon: List, action: onOpenToc},
                ].map(({label, icon: Icon, action}) => (
                  <button
                    key={label}
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-lg transition-colors hover:text-accent"
                    onClick={action}
                    title={label}
                    type="button"
                  >
                    <Icon className="h-6 w-6" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          {renderReaderContent()}
          <MangaImageContextMenu
            isTopChromeVisible={showReaderUI}
            viewModel={mangaImageContextMenu}
          />

          {volumePrompt.dialog && <ReaderContinuationDialog {...volumePrompt.dialog} />}
          <ReaderTocDrawer
            chapters={chapters}
            hasToc={hasToc}
            isOpen={isTocOpen}
            itemPluralLabel={messages.book.chapters}
            onClose={onCloseToc}
            onSelectChapter={onSelectChapter}
            onSelectVolume={onSelectVolume}
            title={directoryLabel}
            volumes={volumes}
          />

          {showReaderUI && readerData && !isPageTurnMode && pageCount > 0 ? (
            <ReaderPageProgress
              currentPage={currentPageIndex}
              flow="horizontal"
              isPagePending={false}
              isPaginationComplete
              onPageChange={onSelectPage}
              onReaderActivity={onReaderActivity}
              pageCount={pageCount}
              totalPages={pageCount}
            />
          ) : null}

          <MangaReaderSettingsSheet
            isOpen={isSettingsOpen}
            onClose={onCloseSettings}
            onResetSettings={onResetMangaReaderAppearanceSettings}
            onUpdateScope={onUpdateMangaReaderAppearanceScope}
            onUpdateSetting={onUpdateMangaReaderAppearanceSetting}
            resolvedPageLayout={resolvedPageLayout}
            scope={readerAppearanceScope}
            settings={readerAppearanceEditorSettings}
            showDoubleClickFullscreenSetting={!isStandaloneDisplayMode}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );

  function renderReaderContent() {
    if (isLoading) {
      return (
        <div className="min-h-[100dvh] min-w-full px-6 pt-20">
          <div className="mx-auto mt-20 max-w-md rounded-3xl border border-border-subtle bg-surface px-6 py-12 text-center text-fg-secondary shadow-sm">
            {messages.reader.loading}
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="min-h-[100dvh] min-w-full px-6 pt-20">
          <div className="mx-auto mt-20 max-w-md space-y-4 rounded-3xl border border-danger-border bg-danger-soft px-6 py-8 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button
              className="rounded-full bg-surface px-5 py-2.5 text-sm font-semibold text-fg-primary shadow-sm"
              onClick={(event) => {
                event.stopPropagation();
                onRetry();
              }}
              type="button"
            >
              {messages.common.retry}
            </button>
          </div>
        </div>
      );
    }

    if (!readerData) {
      return null;
    }

    if (isPageTurnMode) {
      return (
        <div key={readerData.selectedVolumeId} className="contents">
          <MangaReaderPageTurn
            currentPageIndex={currentPageIndex}
            isNextVolumeAvailable={isNextVolumeAvailable}
            isPointerInteractionBlocked={mangaImageContextMenu.isPointerInteractionBlocked}
            isPreviousVolumeAvailable={isPreviousVolumeAvailable}
            onBookEnd={onBookEnd}
            onBookStart={onBookStart}
            onRequestVolume={volumePrompt.request}
            onPageImageLoad={onPageImageLoad}
            onReaderActivity={onReaderActivity}
            onSelectPage={onSelectPage}
            onShowReaderUI={onShowReaderUI}
            nextVolumePages={nextVolumePages}
            pages={readerData.pages}
            previousVolumePages={previousVolumePages}
            readerAppearanceSettings={readerAppearanceSettings}
            readerCacheSettings={readerCacheSettings}
            readerRef={readerRef}
            selectedVolumeTitle={readerData.selectedVolumeTitle}
            showReaderUI={showReaderUI}
          />
        </div>
      );
    }

    return (
      <div
        className="min-h-[100dvh] min-w-full cursor-pointer px-0 pb-16 pt-20 md:px-6 md:pt-10"
        onClick={onShowReaderUI}
        onDoubleClick={(event) => {
          handleReaderCenterDoubleClick(
            event,
            readerAppearanceSettings.doubleClickFullscreenMode,
            readerRef.current,
          );
        }}
      >
        <VolumeNavigationButton
          disabled={!isPreviousVolumeAvailable && !onBookStart}
          previousBook={!!onBookStart}
          direction="previous"
          onClick={onBookStart ?? (() => volumePrompt.request('previous'))}
        />

        <MangaReaderScrollPages
          currentPageIndex={currentPageIndex}
          onPageImageLoad={onPageImageLoad}
          nextVolumePages={nextVolumePages}
          pages={readerData.pages}
          previousVolumePages={previousVolumePages}
          readerAppearanceSettings={readerAppearanceSettings}
          readerCacheSettings={readerCacheSettings}
          selectedVolumeTitle={readerData.selectedVolumeTitle}
        />

        <VolumeNavigationButton
          disabled={!isNextVolumeAvailable && !onBookEnd}
          nextBook={!!onBookEnd}
          direction="next"
          onClick={onBookEnd ?? (() => volumePrompt.request('next'))}
        />
      </div>
    );
  }
}

function MangaReaderScrollPages({
  currentPageIndex,
  nextVolumePages,
  onPageImageLoad,
  pages,
  previousVolumePages,
  readerAppearanceSettings,
  readerCacheSettings,
  selectedVolumeTitle,
}: {
  currentPageIndex: number;
  nextVolumePages: MangaReaderPage[];
  onPageImageLoad: (pageIndex: number) => void;
  pages: MangaReaderPage[];
  previousVolumePages: MangaReaderPage[];
  readerAppearanceSettings: MangaReaderAppearanceSettings;
  readerCacheSettings: ReaderCacheSettings;
  selectedVolumeTitle: string;
}) {
  const {getPageImageLoadState, retryPageImage} = useMangaReaderPageImageLoader({
    activePageIndexes: [currentPageIndex],
    currentPageIndex,
    nextVolumePages,
    pages,
    previousVolumePages,
    readerCacheSettings,
  });

  return (
    <div
      className="mx-auto"
      style={getMangaReaderPageStackStyle(readerAppearanceSettings)}
    >
      {pages.map((page, index) => {
        const imageLoadState = getPageImageLoadState(page);

        return (
          <div
            className="manga-scroll-page min-h-[60vh] w-full bg-surface-muted"
            data-manga-page-index={page.index}
            key={page.index}
          >
            {imageLoadState.status === 'loaded' ? (
              <img
                alt={`${selectedVolumeTitle} ${messages.reader.pageLabel} ${index + 1}`}
                className="manga-reader-image block h-auto w-full select-none"
                data-manga-image-url={page.imageUrl}
                data-manga-page-index={page.index}
                data-manga-reader-image="true"
                decoding="async"
                draggable={false}
                fetchPriority={index === currentPageIndex ? 'high' : 'auto'}
                loading={index === currentPageIndex ? 'eager' : 'lazy'}
                onLoad={() => onPageImageLoad(page.index)}
                src={imageLoadState.objectUrl}
              />
            ) : (
              <MangaReaderPageLoadingState
                loadState={imageLoadState}
                onRetry={() => retryPageImage(page)}
                pageIndex={index}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function VolumeNavigationButton({
  nextBook,
  previousBook,
  direction,
  disabled,
  onClick,
}: {
  nextBook?: boolean;
  previousBook?: boolean;
  direction: 'next' | 'previous';
  disabled: boolean;
  onClick: () => void;
}) {
  const isNext = direction === 'next';
  const Icon = isNext ? ChevronDown : ChevronUp;
  const label = nextBook
    ? messages.reader.nextBook
    : previousBook
      ? messages.reader.previousBook
      : isNext
        ? messages.reader.nextVolume
        : messages.reader.previousVolume;

  return (
    <div className="flex justify-center px-6 py-8">
      <button
        className="group inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-6 py-3 text-sm font-bold text-fg-primary shadow-sm transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
        type="button"
      >
        {!isNext && <Icon className="h-4 w-4 transition-transform group-hover:-translate-y-1" />}
        {label}
        {isNext && <Icon className="h-4 w-4 transition-transform group-hover:translate-y-1" />}
      </button>
    </div>
  );
}
