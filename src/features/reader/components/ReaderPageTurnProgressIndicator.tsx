import {useEffect, useRef, useState} from 'react';

import {messages} from '@/i18n';

interface ReaderPageTurnProgressIndicatorProps {
  currentPage: number;
  onPageChange: (pageIndex: number) => void;
  pageCount: number;
  pageProgress: number;
}

export function ReaderPageTurnProgressIndicator({
  currentPage,
  onPageChange,
  pageCount,
  pageProgress,
}: ReaderPageTurnProgressIndicatorProps) {
  const sliderMax = Math.max(pageCount - 1, 0);
  const [sliderValue, setSliderValue] = useState(() => clampSliderValue(pageProgress - 1, sliderMax));
  const isSliderDraggingRef = useRef(false);
  const displayedPageProgress = isSliderDraggingRef.current ? sliderValue + 1 : pageProgress;
  const displayedPage = isSliderDraggingRef.current
    ? clampPageNumber(Math.round(sliderValue) + 1, pageCount)
    : currentPage;
  const progressPercent = Math.round(
    (clampPageNumber(displayedPageProgress, pageCount) / Math.max(pageCount, 1)) * 100,
  );
  const isSliderDisabled = pageCount <= 1;

  useEffect(() => {
    if (!isSliderDraggingRef.current) {
      setSliderValue(clampSliderValue(pageProgress - 1, sliderMax));
    }
  }, [pageProgress, sliderMax]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-6">
      <div
        className="pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-full border border-border-subtle bg-surface/95 px-4 py-2 text-xs font-semibold text-fg-secondary shadow-lg backdrop-blur-sm"
        onClick={(event) => event.stopPropagation()}
        onPointerCancel={(event) => {
          isSliderDraggingRef.current = false;
          setSliderValue(clampSliderValue(pageProgress - 1, sliderMax));
          event.stopPropagation();
        }}
        onPointerDown={(event) => {
          isSliderDraggingRef.current = true;
          event.stopPropagation();
        }}
        onPointerMove={(event) => event.stopPropagation()}
        onPointerUp={(event) => {
          isSliderDraggingRef.current = false;
          setSliderValue(clampSliderValue(pageProgress - 1, sliderMax));
          event.stopPropagation();
        }}
      >
        <span className="shrink-0 tabular-nums">
          {messages.reader.chapterPageProgress(displayedPage, pageCount)}
        </span>
        <input
          aria-label="Current chapter page"
          className="h-2 min-w-0 flex-1 appearance-none rounded-lg bg-surface-muted accent-pink-500 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isSliderDisabled}
          max={sliderMax}
          min={0}
          onChange={(event) => {
            const nextValue = Number(event.target.value);
            setSliderValue(nextValue);
            onPageChange(Math.round(nextValue));
          }}
          step={0.001}
          type="range"
          value={sliderValue}
        />
        <span className="shrink-0 tabular-nums">{progressPercent}%</span>
      </div>
    </div>
  );
}

function clampSliderValue(value: number, max: number) {
  return Math.min(Math.max(value, 0), max);
}

function clampPageNumber(value: number, pageCount: number) {
  return Math.min(Math.max(value, 1), Math.max(pageCount, 1));
}
