import {useMemo, useRef, useState} from 'react';

import {MangaReaderOverlay} from '@/features/reader/components/MangaReaderOverlay';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {
  mangaReaderAppearanceSettingsDefaults,
  type MangaReaderAppearanceSettingKey,
  type MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import {
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import type {
  MangaReaderPayload,
  SelectableBook,
  TocChapter,
} from '@/features/library/models/types';
import type {
  EpubReaderVisualFixture,
  MangaReaderVisualFixture,
  ReaderVisualContractFixtures,
} from '@/features/reader/models/readerVisualContractFixtures';

interface ReaderVisualContractAppProps {
  fixtures: ReaderVisualContractFixtures;
  scenario: string;
}

export function ReaderVisualContractApp({
  fixtures,
  scenario,
}: ReaderVisualContractAppProps) {
  return (
    <main data-visual-contract-ready="true">
      {scenario === fixtures.epub.scenarioId ? (
        <EpubReaderVisualScenario fixture={fixtures.epub} />
      ) : scenario === fixtures.manga.scenarioId ? (
        <MangaReaderVisualScenario fixture={fixtures.manga} />
      ) : (
        <p>Unknown reader visual-contract scenario: {scenario}</p>
      )}
    </main>
  );
}

function EpubReaderVisualScenario({fixture}: {fixture: EpubReaderVisualFixture}) {
  const readerRef = useRef<HTMLDivElement>(null);
  const [appearance, setAppearance] = useState<ReaderAppearanceSettings>({
    ...readerAppearanceSettingsDefaults,
    ...fixture.appearance,
  });
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isTocOpen, setTocOpen] = useState(false);
  const [showReaderUI, setShowReaderUI] = useState(true);
  const chapters = useMemo<TocChapter[]>(
    () => fixture.chapters.map((chapter) => ({
      id: chapter.id,
      isActive: chapter.id === fixture.selectedChapterId,
      majorTitle: chapter.majorTitle,
      pageCount: chapter.pageCount,
      title: chapter.title,
    })),
    [fixture],
  );

  function updateAppearance<K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) {
    setAppearance((current) => ({...current, [key]: value}));
  }

  return (
    <ReaderOverlay
      activeBook={{id: fixture.bookId, title: fixture.title}}
      bookId={fixture.bookId}
      chapterCacheVersion={0}
      chapterId={fixture.selectedChapterId}
      chapterParagraphs={fixture.paragraphs}
      chapterTitle={fixture.selectedChapterTitle}
      chapters={chapters}
      error={null}
      getCachedChapterEntry={() => null}
      horizontalPagePosition="first"
      isLoading={false}
      isNextChapterAvailable
      isOpen
      isPageTurnMode={false}
      isPreviousChapterAvailable
      isRestoringProgress={false}
      isSettingsOpen={isSettingsOpen}
      isTocOpen={isTocOpen}
      isVerticalPageTurnMode={false}
      nextChapterId={fixture.chapters.at(2)?.id ?? null}
      onCloseReader={noOp}
      onCloseSettings={() => setSettingsOpen(false)}
      onCloseToc={() => setTocOpen(false)}
      onNextChapter={noOp}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenToc={() => setTocOpen(true)}
      onPreviousChapter={noOp}
      onReaderActivity={noOp}
      onReaderLinkClick={noOp}
      onReaderProgressChange={noOp}
      onReaderScroll={noOp}
      onResetReaderAppearanceSettings={() => setAppearance(readerAppearanceSettingsDefaults)}
      onRetry={noOp}
      onSelectChapter={noOp}
      onShowReaderUI={() => setShowReaderUI(true)}
      onUpdateReaderAppearanceScope={noOp}
      onUpdateReaderAppearanceSetting={updateAppearance}
      previousChapterId={fixture.chapters.at(0)?.id ?? null}
      readerAppearanceEditorSettings={appearance}
      readerAppearanceScope="global"
      readerAppearanceSettings={appearance}
      readerRef={readerRef}
      showReaderAppearanceScopeSelector={false}
      showReaderUI={showReaderUI}
      verticalPagePosition="first"
    />
  );
}

function MangaReaderVisualScenario({fixture}: {fixture: MangaReaderVisualFixture}) {
  const readerRef = useRef<HTMLDivElement>(null);
  const [appearance, setAppearance] = useState<MangaReaderAppearanceSettings>({
    ...mangaReaderAppearanceSettingsDefaults,
    ...fixture.appearance,
  });
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isTocOpen, setTocOpen] = useState(false);
  const [showReaderUI, setShowReaderUI] = useState(true);
  const readerData = useMemo<MangaReaderPayload>(() => ({
    author: fixture.author,
    bookId: fixture.bookId,
    contentRevision: fixture.contentRevision,
    pages: fixture.pages.map((page) => ({
      height: page.height,
      imageUrl: `/${page.imageAsset}`,
      index: page.index,
      sourcePageIndexes: page.sourcePageIndexes,
      width: page.width,
    })),
    readerKind: 'manga',
    selectedVolumeId: fixture.selectedVolumeId,
    selectedVolumeTitle: fixture.selectedVolumeTitle,
    title: fixture.title,
    volumes: fixture.volumes,
  }), [fixture]);
  const activeBook = useMemo<SelectableBook>(() => ({
    author: fixture.author,
    bookType: 'Manga',
    cover: `/${fixture.pages[0]!.imageAsset}`,
    id: fixture.bookId,
    isCompleted: false,
    isFavorite: false,
    shelfId: 'visual-contract',
    title: fixture.title,
  }), [fixture]);
  const volumes = useMemo<TocChapter[]>(
    () => fixture.volumes.map((volume) => ({
      detail: volume.pageCount != null ? `${volume.pageCount} pages` : undefined,
      id: volume.id,
      isActive: volume.id === fixture.selectedVolumeId,
      title: volume.title,
    })),
    [fixture],
  );

  function updateAppearance<K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) {
    setAppearance((current) => ({...current, [key]: value}));
  }

  return (
    <MangaReaderOverlay
      activeBook={activeBook}
      chapters={[]}
      currentPageIndex={currentPageIndex}
      error={null}
      hasToc={false}
      isLoading={false}
      isNextVolumeAvailable
      isOpen
      isPreviousVolumeAvailable={false}
      isSettingsOpen={isSettingsOpen}
      isTocOpen={isTocOpen}
      nextVolumePages={[]}
      onCloseReader={noOp}
      onCloseSettings={() => setSettingsOpen(false)}
      onCloseToc={() => setTocOpen(false)}
      onNextVolume={noOp}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenToc={() => setTocOpen(true)}
      onPageImageLoad={noOp}
      onPreviousVolume={noOp}
      onReaderActivity={noOp}
      onReaderScroll={noOp}
      onResetMangaReaderAppearanceSettings={() =>
        setAppearance(mangaReaderAppearanceSettingsDefaults)}
      onRetry={noOp}
      onSelectChapter={noOp}
      onSelectPage={setCurrentPageIndex}
      onSelectVolume={noOp}
      onShowReaderUI={() => setShowReaderUI(true)}
      onUpdateMangaReaderAppearanceScope={noOp}
      onUpdateMangaReaderAppearanceSetting={updateAppearance}
      previousVolumePages={[]}
      readerAppearanceEditorSettings={appearance}
      readerAppearanceScope="global"
      readerAppearanceSettings={appearance}
      readerCacheSettings={readerCacheSettingsDefaults}
      readerData={readerData}
      readerRef={readerRef}
      resolvedPageLayout={
        appearance.pageLayoutMode === 'adaptive' ? 'single' : appearance.pageLayoutMode
      }
      showReaderUI={showReaderUI}
      volumes={volumes}
    />
  );
}

function noOp() {}
