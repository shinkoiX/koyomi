import {useEffect, useRef, useState} from 'react';

import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

interface ReaderPageProgressProps {
  currentPage: number;
  flow: ReaderPageFlow;
  isPagePending: boolean;
  isPaginationComplete: boolean;
  onPageChange: (pageIndex: number) => void;
  pageCount: number;
  totalPages: number;
}

export function ReaderPageProgress({
  currentPage,
  flow,
  isPagePending,
  isPaginationComplete,
  onPageChange,
  pageCount,
  totalPages,
}: ReaderPageProgressProps) {
  const knownPageCount = Math.max(1, pageCount);
  const displayTotalPages = isPagePending ? knownPageCount : Math.max(totalPages, currentPage + 1);
  const pageSliderMax = Math.max(0, pageCount - 1);
  const [sliderPage, setSliderPage] = useState(() => clampPageSliderValue(currentPage, pageSliderMax));
  const isSliderDraggingRef = useRef(false);
  const displayPage = Math.round(clampPageSliderValue(sliderPage, pageSliderMax));
  const pageCountLabel = isPagePending
    ? `${knownPageCount}${isPaginationComplete ? '' : '+'}`
    : `${displayPage + 1} / ${displayTotalPages}${isPaginationComplete ? '' : '+'}`;
  const progressPercent = Math.round(((displayPage + 1) / displayTotalPages) * 100);
  const progressPercentLabel = isPagePending ? '--' : `${progressPercent}%`;
  const isPageSliderDisabled = isPagePending || pageCount <= 1;

  useEffect(() => {
    if (!isSliderDraggingRef.current) {
      setSliderPage(clampPageSliderValue(currentPage, pageSliderMax));
    }
  }, [currentPage, pageSliderMax]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-6">
      <div
        className="pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-full border border-border-subtle bg-surface/95 px-4 py-2 text-xs font-semibold text-fg-secondary shadow-lg backdrop-blur-sm"
        onClick={(event) => event.stopPropagation()}
        onPointerCancel={(event) => {
          isSliderDraggingRef.current = false;
          event.stopPropagation();
        }}
        onPointerDown={(event) => {
          isSliderDraggingRef.current = true;
          event.stopPropagation();
        }}
        onPointerMove={(event) => event.stopPropagation()}
        onPointerUp={(event) => {
          isSliderDraggingRef.current = false;
          event.stopPropagation();
        }}
      >
        <span className="shrink-0 tabular-nums">{pageCountLabel}</span>
        <input
          aria-label="Current chapter page"
          className="h-2 min-w-0 flex-1 appearance-none rounded-lg bg-surface-muted accent-pink-500 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isPageSliderDisabled}
          max={pageSliderMax}
          min={0}
          onChange={(event) => {
            const nextPage = Number(event.target.value);
            setSliderPage(nextPage);
            onPageChange(Math.round(nextPage));
          }}
          style={{direction: flow === 'vertical' ? 'rtl' : 'ltr'}}
          type="range"
          value={clampPageSliderValue(sliderPage, pageSliderMax)}
        />
        <span className="shrink-0 tabular-nums">{progressPercentLabel}</span>
      </div>
    </div>
  );
}

function clampPageSliderValue(value: number, max: number) {
  return Math.min(Math.max(value, 0), max);
}
