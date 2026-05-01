import {useEffect, useMemo, useState} from 'react';

import {CoverImage} from './CoverImage';

const gridCoverCount = 4;
const maxCollageCoverCount = 24;
const gridRotationIntervalMs = 12000;

interface CoverCollageProps {
  className: string;
  cover?: string;
  covers?: string[];
  title: string;
  variant?: 'portrait' | 'landscape';
}

export function CoverCollage({
  className,
  cover = '',
  covers = [],
  title,
}: CoverCollageProps) {
  const previewCovers = useMemo(() => normalizePreviewCovers(covers, cover), [cover, covers]);
  const pageCount = getGridPageCount(previewCovers.length);
  const [pageIndex, setPageIndex] = useState(() => getInitialGridPageIndex(title, previewCovers));
  const activePageIndex = pageCount === 0 ? 0 : pageIndex % pageCount;

  useEffect(() => {
    setPageIndex(getInitialGridPageIndex(title, previewCovers));
  }, [previewCovers, title]);

  useEffect(() => {
    if (pageCount < 2) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setPageIndex((currentPageIndex) => currentPageIndex + 1);
    }, gridRotationIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [pageCount]);

  if (previewCovers.length < 2) {
    return (
      <CoverImage
        cover={previewCovers[0] ?? ''}
        imageClassName={className}
        title={title}
      />
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface-muted ${className}`.trim()}>
      {Array.from({length: pageCount}, (_, gridPageIndex) => (
        <div key={gridPageIndex} className="absolute inset-0">
          <CoverGridPage
            covers={getVisibleGridCovers(previewCovers, gridPageIndex)}
            isActive={gridPageIndex === activePageIndex}
            title={title}
          />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-overlay/8 via-transparent to-surface/5" />
    </div>
  );
}

function CoverGridPage({
  covers,
  isActive,
  title,
}: {
  covers: string[];
  isActive: boolean;
  title: string;
}) {
  return (
    <div
      className={`absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 p-0.5 transition-opacity duration-[1400ms] ease-out ${
        isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      {covers.map((cover, index) => (
        <div
          key={`${cover}-${index}`}
          className="min-h-0 min-w-0 overflow-hidden rounded-[3px] bg-surface-muted shadow-sm"
        >
          <CoverImage
            cover={cover}
            imageClassName="h-full w-full brightness-110"
            title={`${title} ${index + 1}`}
          />
        </div>
      ))}
    </div>
  );
}

function getGridPageCount(coverCount: number) {
  if (coverCount < 2) {
    return 0;
  }

  return Math.max(1, Math.ceil(coverCount / gridCoverCount));
}

function getVisibleGridCovers(covers: string[], pageIndex: number) {
  if (covers.length === 0) {
    return [];
  }

  const pageStartIndex = (pageIndex * gridCoverCount) % covers.length;

  return Array.from({length: gridCoverCount}, (_, index) => covers[(pageStartIndex + index) % covers.length]);
}

function getInitialGridPageIndex(title: string, covers: string[]) {
  if (covers.length <= gridCoverCount) {
    return 0;
  }

  return getStableLayoutIndex(`${title}|${covers.join('|')}`, Math.ceil(covers.length / gridCoverCount));
}

function normalizePreviewCovers(covers: string[], cover: string) {
  const values = cover ? [cover, ...covers] : covers;
  const previewCovers: string[] = [];

  for (const value of values) {
    const normalizedValue = value.trim();

    if (normalizedValue && !previewCovers.includes(normalizedValue)) {
      previewCovers.push(normalizedValue);
    }

    if (previewCovers.length === maxCollageCoverCount) {
      break;
    }
  }

  return previewCovers;
}

function getStableLayoutIndex(value: string, variantCount: number) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash % variantCount;
}
