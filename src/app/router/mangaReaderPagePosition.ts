import type {MangaReaderPayload} from '@/features/library/models/types';
import type {MangaReaderAppearanceSettings} from '@/features/reader/config/mangaAppearanceSettings';

export function getCurrentMangaPageIndex(readerElement: HTMLDivElement, fallbackPageIndex: number) {
  const pageElements = Array.from(readerElement.querySelectorAll<HTMLElement>('[data-manga-page-index]'));

  if (pageElements.length === 0) {
    return fallbackPageIndex;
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

export function findMangaDisplayPageIndexBySourcePage(readerData: MangaReaderPayload, sourcePageIndex: number) {
  const displayPage = readerData.pages.find((page) => page.sourcePageIndexes.includes(sourcePageIndex));

  return displayPage?.index ?? Math.min(Math.max(sourcePageIndex, 0), Math.max(readerData.pages.length - 1, 0));
}

export function shouldRestoreMangaPageSourceAfterAppearanceChange(
  currentSettings: MangaReaderAppearanceSettings,
  nextSettings: MangaReaderAppearanceSettings,
) {
  return currentSettings.pageLayoutMode !== nextSettings.pageLayoutMode ||
    currentSettings.pageTurnDirection !== nextSettings.pageTurnDirection;
}
