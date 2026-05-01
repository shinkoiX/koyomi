import {useEffect, useMemo, useState} from 'react';

import {CoverImage} from './CoverImage';

const slideIntervalMs = 12000;
const slideStaggerMs = 200;
const slideStaggerSlots = 8;

interface CoverSlideshowProps {
  className: string;
  cover?: string;
  covers?: string[];
  playbackSeed?: number;
  staggerIndex?: number;
  title: string;
}

export function CoverSlideshow({
  className,
  cover = '',
  covers = [],
  playbackSeed,
  staggerIndex = 0,
  title,
}: CoverSlideshowProps) {
  const previewCovers = useMemo(() => normalizePreviewCovers(covers, cover), [cover, covers]);
  const [localPlaybackSeed] = useState(createCoverSlideshowPlaybackSeed);
  const activePlaybackSeed = playbackSeed ?? localPlaybackSeed;
  const slideIdentity = `${title}|${previewCovers.join('|')}`;
  const [activeIndex, setActiveIndex] = useState(() =>
    getTimeSeededSlideIndex(activePlaybackSeed, slideIdentity, previewCovers.length),
  );

  useEffect(() => {
    setActiveIndex(getTimeSeededSlideIndex(activePlaybackSeed, slideIdentity, previewCovers.length));
  }, [activePlaybackSeed, previewCovers.length, slideIdentity]);

  useEffect(() => {
    if (previewCovers.length < 2) {
      return;
    }

    let intervalId: number | null = null;
    const timeoutId = window.setTimeout(() => {
      setActiveIndex((currentIndex) => getTimeRandomNextSlideIndex(currentIndex, previewCovers.length));
      intervalId = window.setInterval(() => {
        setActiveIndex((currentIndex) => getTimeRandomNextSlideIndex(currentIndex, previewCovers.length));
      }, slideIntervalMs);
    }, getInitialSlideDelay(activePlaybackSeed, staggerIndex));

    return () => {
      window.clearTimeout(timeoutId);

      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [activePlaybackSeed, previewCovers.length, staggerIndex]);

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

function getInitialSlideDelay(playbackSeed: number, staggerIndex: number) {
  return getTimeSeededDelay(playbackSeed) + getSlideStaggerDelay(staggerIndex);
}

export function createCoverSlideshowPlaybackSeed() {
  return Math.floor(Date.now() + performance.now() * 1000);
}

function getTimeSeededDelay(playbackSeed: number) {
  return playbackSeed % slideIntervalMs;
}

function getTimeSeededSlideIndex(playbackSeed: number, slideIdentity: string, slideCount: number) {
  if (slideCount === 0) {
    return 0;
  }

  return hashSlidePlaybackKey(`${playbackSeed}|${slideIdentity}`) % slideCount;
}

function getTimeRandomNextSlideIndex(currentIndex: number, slideCount: number) {
  if (slideCount < 2) {
    return currentIndex;
  }

  return (currentIndex + 1 + (createCoverSlideshowPlaybackSeed() % (slideCount - 1))) % slideCount;
}

function hashSlidePlaybackKey(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash;
}

function normalizePreviewCovers(covers: string[], cover: string) {
  const values = cover ? [cover, ...covers] : covers;
  const previewCovers: string[] = [];

  for (const value of values) {
    const normalizedValue = value.trim();

    if (normalizedValue && !previewCovers.includes(normalizedValue)) {
      previewCovers.push(normalizedValue);
    }

  }

  return previewCovers;
}
