import type {MangaReaderPayload} from '@/features/library/models/types';
import type {MangaReaderAppearanceSettings} from '@/features/reader/config/mangaAppearanceSettings';

export function getCurrentMangaPageIndex(readerElement: HTMLDivElement, fallbackPageIndex: number) {
  const pageElements = Array.from(readerElement.querySelectorAll<HTMLElement>('[data-manga-page-index]'));

  if (pageElements.length === 0) {
    return fallbackPageIndex;
  }

  if (
    readerElement.scrollHeight > readerElement.clientHeight &&
    readerElement.scrollTop + readerElement.clientHeight >= readerElement.scrollHeight - 2
  ) {
    const lastPageIndex = Number(pageElements.at(-1)?.dataset.mangaPageIndex);

    if (Number.isInteger(lastPageIndex) && lastPageIndex >= 0) {
      return lastPageIndex;
    }
  }

  const readerRect = readerElement.getBoundingClientRect();
  const anchorY = readerRect.top + readerRect.height * 0.35;
  let currentPageIndex = 0;

  for (const pageElement of pageElements) {
    if (pageElement.getBoundingClientRect().top > anchorY) {
      break;
    }

    const pageIndex = Number(pageElement.dataset.mangaPageIndex);

    if (Number.isInteger(pageIndex) && pageIndex >= 0) {
      currentPageIndex = pageIndex;
    }
  }

  return currentPageIndex;
}

export function scrollMangaPageIntoView(readerElement: HTMLDivElement, pageIndex: number) {
  const targetElement = readerElement.querySelector<HTMLElement>(`[data-manga-page-index="${pageIndex}"]`);

  if (!targetElement) {
    readerElement.scrollTo({top: 0});
    return;
  }

  readerElement.scrollTo({
    top: readerElement.scrollTop + targetElement.getBoundingClientRect().top - readerElement.getBoundingClientRect().top,
  });
}

export function getMangaDisplayPageSourceIndex(readerData: MangaReaderPayload | null, pageIndex: number) {
  const currentPage = readerData?.pages[pageIndex];

  return currentPage?.sourcePageIndexes[0] ?? pageIndex;
}

export function getMangaDisplayPageSourceOffset(readerData: MangaReaderPayload, pageIndex: number) {
  const sourcePageIndex = getMangaDisplayPageSourceIndex(readerData, pageIndex);

  return readerData.pages
    .slice(0, Math.max(pageIndex, 0))
    .filter((page) => page.sourcePageIndexes.includes(sourcePageIndex))
    .length;
}

export function getMangaSourcePageProgress(readerData: MangaReaderPayload, pageIndex: number) {
  const currentPage = readerData.pages[pageIndex];
  const maxSourcePageIndex = getMangaMaxSourcePageIndex(readerData);

  if (!currentPage) {
    return 0;
  }

  if (maxSourcePageIndex === 0) {
    return currentPage.sourcePageIndexes.includes(0) ? 1 : 0;
  }

  const furthestSourcePageIndex = Math.max(...currentPage.sourcePageIndexes);

  return Math.min(Math.max(furthestSourcePageIndex / maxSourcePageIndex, 0), 1);
}

export function findMangaDisplayPageIndexBySourcePage(
  readerData: MangaReaderPayload,
  sourcePageIndex: number,
  sourcePageOffset = 0,
) {
  const displayPages = readerData.pages.filter((page) => page.sourcePageIndexes.includes(sourcePageIndex));
  const displayPage = displayPages[Math.min(Math.max(sourcePageOffset, 0), Math.max(displayPages.length - 1, 0))];

  return displayPage?.index ?? Math.min(Math.max(sourcePageIndex, 0), Math.max(readerData.pages.length - 1, 0));
}

export function getVisibleMangaDisplayPageIndex(input: {
  currentPageIndex: number;
  isReaderDataCurrent: boolean;
  pendingRestoreSourcePageIndex: number | null;
  pendingRestoreSourcePageOffset: number;
  readerData: MangaReaderPayload | null;
}) {
  return input.readerData && input.isReaderDataCurrent && input.pendingRestoreSourcePageIndex !== null
    ? findMangaDisplayPageIndexBySourcePage(
      input.readerData,
      input.pendingRestoreSourcePageIndex,
      input.pendingRestoreSourcePageOffset,
    )
    : input.currentPageIndex;
}

export function getMangaLayoutRestoreTarget(readerData: MangaReaderPayload | null, pageIndex: number) {
  // Initial layout settings may arrive after saved progress. Only a displayed page can replace it.
  if (!readerData?.pages[pageIndex]) return null;

  return {
    pageIndex: getMangaDisplayPageSourceIndex(readerData, pageIndex),
    pageOffset: getMangaDisplayPageSourceOffset(readerData, pageIndex),
  };
}

export function getMangaInitialProgressRestoreKey(
  bookId: string,
  target: {pageIndex: number; pageOffset: number; volumeId: string},
) {
  return `${bookId}:${target.volumeId}:${target.pageIndex}:${target.pageOffset}`;
}

function getMangaMaxSourcePageIndex(readerData: MangaReaderPayload) {
  return Math.max(
    0,
    ...readerData.pages.flatMap((page) => page.sourcePageIndexes),
  );
}

export function shouldRestoreMangaPageSourceAfterAppearanceChange(
  currentSettings: MangaReaderAppearanceSettings,
  nextSettings: MangaReaderAppearanceSettings,
) {
  return currentSettings.pageLayoutMode !== nextSettings.pageLayoutMode ||
    currentSettings.doublePageIncludesCover !== nextSettings.doublePageIncludesCover ||
    currentSettings.pageTurnDirection !== nextSettings.pageTurnDirection;
}
