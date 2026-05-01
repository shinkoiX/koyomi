import {useEffect, useMemo, useState} from 'react';

import {CoverImage} from './CoverImage';

const slideIntervalMs = 12000;
const slideStaggerMs = 200;
const slideStaggerSlots = 8;
const maxSlideCoverCount = 4;

interface CoverSlideshowProps {
  className: string;
  cover?: string;
  covers?: string[];
  staggerIndex?: number;
  title: string;
}

export function CoverSlideshow({
  className,
  cover = '',
  covers = [],
  staggerIndex = 0,
  title,
}: CoverSlideshowProps) {
  const previewCovers = useMemo(() => normalizePreviewCovers(covers, cover), [cover, covers]);
  const [activeIndex, setActiveIndex] = useState(() => getStableSlideIndex(`${title}|${previewCovers.join('|')}`, previewCovers.length));

  useEffect(() => {
    setActiveIndex(getStableSlideIndex(`${title}|${previewCovers.join('|')}`, previewCovers.length));
  }, [previewCovers, title]);

  useEffect(() => {
    if (previewCovers.length < 2) {
      return;
    }

    let intervalId: number | null = null;
    const timeoutId = window.setTimeout(() => {
      setActiveIndex((currentIndex) => (currentIndex + 1) % previewCovers.length);
      intervalId = window.setInterval(() => {
        setActiveIndex((currentIndex) => (currentIndex + 1) % previewCovers.length);
      }, slideIntervalMs);
    }, slideIntervalMs + getSlideStaggerDelay(staggerIndex));

    return () => {
      window.clearTimeout(timeoutId);

      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [previewCovers.length, staggerIndex]);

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
      {previewCovers.map((previewCover, index) => (
        <div
          key={previewCover}
          className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out ${
            index === activeIndex ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <CoverImage
            cover={previewCover}
            imageClassName="h-full w-full"
            title={title}
          />
        </div>
      ))}
    </div>
  );
}

function getSlideStaggerDelay(staggerIndex: number) {
  return (staggerIndex % slideStaggerSlots) * slideStaggerMs;
}

function normalizePreviewCovers(covers: string[], cover: string) {
  const values = cover ? [cover, ...covers] : covers;
  const previewCovers: string[] = [];

  for (const value of values) {
    const normalizedValue = value.trim();

    if (normalizedValue && !previewCovers.includes(normalizedValue)) {
      previewCovers.push(normalizedValue);
    }

    if (previewCovers.length === maxSlideCoverCount) {
      break;
    }
  }

  return previewCovers;
}

function getStableSlideIndex(value: string, slideCount: number) {
  if (slideCount === 0) {
    return 0;
  }

  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash % slideCount;
}
