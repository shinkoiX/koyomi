import {useEffect, useState} from 'react';

import type {MangaReaderPageImageLoadState} from '@/features/reader/models/mangaPageImageCache';
import {messages} from '@/i18n';

const loadingIndicatorDelayMs = 150;

export function MangaReaderPageLoadingState({
  loadState,
  onRetry,
  pageIndex,
}: {
  loadState: MangaReaderPageImageLoadState;
  onRetry: () => void;
  pageIndex: number;
}) {
  const isError = loadState.status === 'error';
  const [isVisible, setIsVisible] = useState(isError);

  useEffect(() => {
    if (isError) {
      setIsVisible(true);
      return;
    }

    setIsVisible(false);
    const timeoutId = window.setTimeout(() => {
      setIsVisible(true);
    }, loadingIndicatorDelayMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isError, pageIndex]);

  if (!isError && !isVisible) {
    return <div className="h-full w-full" />;
  }

  const loadedSizeLabel = loadState.loadedBytes > 0 ? formatMangaReaderPageBytes(loadState.loadedBytes) : null;
  const speedLabel = formatMangaReaderPageSpeed(loadState.speedBytesPerSecond);
  const percent = getMangaReaderPageLoadPercent(loadState);
  const transferLabel = loadedSizeLabel
    ? messages.reader.mangaPageLoadTransfer(loadedSizeLabel, speedLabel)
    : null;

  return (
    <div className="flex h-full w-full items-center justify-center px-6">
      <div className="w-full max-w-xs rounded-lg border border-border-subtle bg-surface/90 px-5 py-4 text-center shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
          {isError
            ? messages.reader.mangaPageLoadFailed(pageIndex + 1)
            : messages.reader.mangaPageLoading(pageIndex + 1)}
        </div>

        {percent !== null ? (
          <div className="mt-2 text-2xl font-bold text-fg-primary">
            {messages.reader.mangaPageLoadPercent(percent)}
          </div>
        ) : null}

        {percent !== null && !isError ? (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent-vivid transition-[width] duration-150"
              style={{width: `${percent}%`}}
            />
          </div>
        ) : null}

        {transferLabel ? (
          <div className="mt-3 text-xs font-medium text-fg-secondary">
            {transferLabel}
          </div>
        ) : null}

        {isError ? (
          <button
            className="mt-4 rounded-full bg-fg-primary px-5 py-2 text-sm font-semibold text-surface transition-colors hover:bg-accent"
            onClick={(event) => {
              event.stopPropagation();
              onRetry();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            type="button"
          >
            {messages.common.retry}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function getMangaReaderPageLoadPercent(loadState: MangaReaderPageImageLoadState) {
  if (!loadState.totalBytes || loadState.totalBytes <= 0 || loadState.loadedBytes <= 0) {
    return null;
  }

  return Math.min(100, Math.max(1, Math.floor((loadState.loadedBytes / loadState.totalBytes) * 100)));
}

function formatMangaReaderPageSpeed(bytesPerSecond: number | null) {
  if (!bytesPerSecond || bytesPerSecond <= 0) {
    return null;
  }

  return `${formatMangaReaderPageBytes(bytesPerSecond)}/s`;
}

function formatMangaReaderPageBytes(bytes: number) {
  if (bytes < 1024) {
    return `${Math.max(0, Math.round(bytes))} B`;
  }

  const units = ['KB', 'MB', 'GB'] as const;
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}
