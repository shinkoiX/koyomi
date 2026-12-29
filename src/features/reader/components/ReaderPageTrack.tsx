import {useLayoutEffect, useRef, type CSSProperties} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

import {snapReaderPageOffsetToDevicePixel} from './readerPageDom';
import {ReaderPageSurface} from './ReaderPageSurface';
import {
  resetReaderCrossPageTrackForwardOffset,
  restoreReaderCrossPageTrackForwardOffset,
} from './readerCrossPageTrack';
import type {ReaderCrossPageSelectionView} from './useReaderCrossPageSelection';
import {
  getReaderPageSurfaceOffset,
  readerPageSlideDurationMs,
  type ReaderPageSlideState,
} from './useReaderPageSlide';

interface ReaderPageTrackProps {
  activePage: number;
  chapterId: string;
  contentStyle: CSSProperties;
  crossPageSelectionView: ReaderCrossPageSelectionView | null;
  flow: ReaderPageFlow;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  pages: string[];
  pageSurfaceStyle: CSSProperties;
  readerAppearanceSettings: ReaderAppearanceSettings;
  slideState: ReaderPageSlideState | null;
}

export function ReaderPageTrack({
  activePage,
  chapterId,
  contentStyle,
  crossPageSelectionView,
  flow,
  onReaderLinkClick,
  pages,
  pageSurfaceStyle,
  readerAppearanceSettings,
  slideState,
}: ReaderPageTrackProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const trackElement = trackRef.current;

    if (!trackElement) {
      return;
    }

    if (!crossPageSelectionView) {
      resetReaderCrossPageTrackForwardOffset(trackElement);
      return;
    }

    restoreReaderCrossPageTrackForwardOffset(flow, trackElement);
  }, [crossPageSelectionView, flow]);

  return (
    <div
      className={`reader-page-track absolute inset-0 ${crossPageSelectionView
        ? `reader-cross-page-selection-track flex overscroll-none ${
            flow === 'horizontal'
              ? 'flex-col overflow-y-hidden'
              : 'flex-row-reverse overflow-x-hidden'
          }`
        : ''}`}
      ref={trackRef}
      style={getPageTrackStyle(crossPageSelectionView, slideState)}
    >
      {getMountedPageIndexes(
        activePage,
        crossPageSelectionView,
        flow,
        pages.length,
        slideState,
      ).map((pageIndex) => {
        const pageHtml = pages[pageIndex] ?? '';
        const isNormalVisiblePage = pageIndex === activePage || pageIndex === slideState?.targetPage;
        const isSelectionPage = crossPageSelectionView !== null
          && pageIndex >= crossPageSelectionView.originPage
          && pageIndex <= crossPageSelectionView.mountedThroughPage;

        const pageOffset = getPageSurfaceOffset(
          flow,
          pageIndex,
          activePage,
          crossPageSelectionView?.originPage ?? null,
        );

        return (
          <ReaderPageSurface
            key={`${chapterId}-${pageIndex}`}
            ariaHidden={!isSelectionPage && !isNormalVisiblePage}
            flow={flow}
            html={pageHtml}
            offsetX={pageOffset.x}
            offsetY={pageOffset.y}
            onReaderLinkClick={onReaderLinkClick}
            pageIndex={pageIndex}
            readerAppearanceSettings={readerAppearanceSettings}
            stacked={isSelectionPage}
            surfaceStyle={pageSurfaceStyle}
            style={contentStyle}
          />
        );
      })}
    </div>
  );
}

function getMountedPageIndexes(
  activePage: number,
  crossPageSelectionView: ReaderCrossPageSelectionView | null,
  flow: ReaderPageFlow,
  pageCount: number,
  slideState: ReaderPageSlideState | null,
) {
  if (crossPageSelectionView) {
    const pageIndexes = Array.from(
      {length: crossPageSelectionView.mountedThroughPage - crossPageSelectionView.originPage + 1},
      (_, index) => crossPageSelectionView.originPage + index,
    );

    return pageIndexes;
  }

  return Array.from(new Set([
    activePage,
    ...(slideState ? [slideState.targetPage] : []),
    ...(flow === 'horizontal' ? [activePage + 1] : []),
  ])).filter((pageIndex) => pageIndex >= 0 && pageIndex < pageCount);
}

function getPageTrackStyle(
  crossPageSelectionView: ReaderCrossPageSelectionView | null,
  slideState: ReaderPageSlideState | null,
): CSSProperties {
  if (crossPageSelectionView) {
    return {};
  }

  return {
    transform: slideState
      ? `translate3d(${snapReaderPageOffsetToDevicePixel(slideState.offsetPx)}px, 0, 0)`
      : undefined,
    transition: slideState?.phase === 'settling'
      ? `transform ${readerPageSlideDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
      : undefined,
  };
}

function getPageSurfaceOffset(
  flow: ReaderPageFlow,
  pageIndex: number,
  activePage: number,
  selectionOriginPage: number | null,
) {
  if (selectionOriginPage !== null) {
    return {x: '0%', y: '0%'};
  }

  if (pageIndex === activePage) {
    return {x: '0%', y: '0%'};
  }

  return {
    x: getReaderPageSurfaceOffset(flow, pageIndex > activePage ? 1 : -1),
    y: '0%',
  };
}
