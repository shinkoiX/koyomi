import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {CoverImage} from './CoverImage';

const slideIntervalMs = 12000;
const slideStaggerMs = 200;
const slideStaggerSlots = 8;

interface CoverSlideshowProps {
  className: string;
  cover?: string;
  covers?: string[];
  loadNextCovers?: (count: number) => Promise<string[]>;
  playbackSeed?: number;
  staggerIndex?: number;
  title: string;
}

export function CoverSlideshow({
  className,
  cover = '',
  covers = [],
  loadNextCovers,
  playbackSeed,
  staggerIndex = 0,
  title,
}: CoverSlideshowProps) {
  const previewCovers = useMemo(() => normalizePreviewCovers(covers, cover), [cover, covers]);
  const [localPlaybackSeed] = useState(createCoverSlideshowPlaybackSeed);
  const activePlaybackSeed = playbackSeed ?? localPlaybackSeed;
  const [rotation, setRotation] = useState(() => createSlideshowRotationState(previewCovers));
  const loadNextCoversRef = useRef(loadNextCovers);

  useEffect(() => {
    loadNextCoversRef.current = loadNextCovers;
  }, [loadNextCovers]);

  useEffect(() => {
    setRotation(createSlideshowRotationState(previewCovers));
  }, [previewCovers]);

  const requestNextCover = useCallback(() => {
    const coverLoader = loadNextCoversRef.current;

    if (!coverLoader) {
      return;
    }

    void coverLoader(1)
      .then((nextCovers) => {
        const [nextCover] = normalizePreviewCovers(nextCovers, '');

        if (!nextCover) {
          return;
        }

        setRotation((currentRotation) => (
          currentRotation.nextCover
            ? currentRotation
            : {
              ...currentRotation,
              layerKeySeed: currentRotation.layerKeySeed + 1,
              nextCover,
              nextLayerKey: `loaded-${currentRotation.layerKeySeed}`,
            }
        ));
      })
      .catch(() => {
        setRotation((currentRotation) => (
          currentRotation.nextCover
            ? currentRotation
            : {
              ...currentRotation,
              layerKeySeed: currentRotation.layerKeySeed + 1,
              nextCover: selectReusableSlideshowCover(currentRotation),
              nextLayerKey: `reuse-${currentRotation.layerKeySeed}`,
            }
        ));
      });
  }, []);

  useEffect(() => {
    if (previewCovers.length < 2) {
      return;
    }

    let intervalId: number | null = null;
    const timeoutId = window.setTimeout(() => {
      setRotation((currentRotation) => rotateSlideshowCover(currentRotation, loadNextCoversRef.current !== undefined));
      requestNextCover();
      intervalId = window.setInterval(() => {
        setRotation((currentRotation) => rotateSlideshowCover(currentRotation, loadNextCoversRef.current !== undefined));
        requestNextCover();
      }, slideIntervalMs);
    }, getInitialSlideDelay(activePlaybackSeed, staggerIndex));

    return () => {
      window.clearTimeout(timeoutId);

      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [activePlaybackSeed, previewCovers.length, requestNextCover, staggerIndex]);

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
      {rotation.previousCover ? (
        <div
          key={rotation.previousLayerKey}
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-[1400ms] ease-out"
        >
          <CoverImage
            cover={rotation.previousCover}
            imageClassName="h-full w-full"
            title={title}
          />
        </div>
      ) : null}
      <div
        key={rotation.activeLayerKey}
        className="absolute inset-0 opacity-100 transition-opacity duration-[1400ms] ease-out"
      >
        <CoverImage
          cover={rotation.activeCover}
          imageClassName="h-full w-full"
          title={title}
        />
      </div>
      {rotation.nextCover ? (
        <div
          key={rotation.nextLayerKey}
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-[1400ms] ease-out"
        >
          <CoverImage
            cover={rotation.nextCover}
            imageClassName="h-full w-full"
            title={title}
          />
        </div>
      ) : null}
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

function normalizePreviewCovers(covers: string[], cover: string) {
  const values = covers.length > 0 ? covers : [cover];
  const previewCovers: string[] = [];

  for (const value of values) {
    const normalizedValue = value.trim();

    if (normalizedValue && !previewCovers.includes(normalizedValue)) {
      previewCovers.push(normalizedValue);
    }
  }

  return previewCovers;
}

interface SlideshowRotationState {
  activeCover: string;
  activeLayerKey: string;
  initialCovers: string[];
  layerKeySeed: number;
  nextCover: string;
  nextInitialCoverIndex: number;
  nextLayerKey: string;
  previousCover: string;
  previousLayerKey: string;
}

function createSlideshowRotationState(initialCovers: string[]): SlideshowRotationState {
  return {
    activeCover: initialCovers[0] ?? '',
    activeLayerKey: 'initial-0',
    initialCovers,
    layerKeySeed: initialCovers.length,
    nextCover: initialCovers[1] ?? '',
    nextInitialCoverIndex: 2,
    nextLayerKey: 'initial-1',
    previousCover: '',
    previousLayerKey: '',
  };
}

function rotateSlideshowCover(
  rotation: SlideshowRotationState,
  shouldLoadNextCover: boolean,
): SlideshowRotationState {
  const nextCover = rotation.nextCover || selectReusableSlideshowCover(rotation);
  const nextInitialCoverIndex = rotation.nextInitialCoverIndex + 1;

  return {
    ...rotation,
    activeCover: nextCover,
    activeLayerKey: rotation.nextLayerKey || `reuse-active-${rotation.layerKeySeed}`,
    layerKeySeed: shouldLoadNextCover ? rotation.layerKeySeed : rotation.layerKeySeed + 1,
    nextCover: shouldLoadNextCover ? '' : selectInitialSlideshowCover(rotation.initialCovers, nextInitialCoverIndex),
    nextInitialCoverIndex,
    nextLayerKey: shouldLoadNextCover ? '' : `cycle-${rotation.nextInitialCoverIndex}`,
    previousCover: rotation.activeCover,
    previousLayerKey: rotation.activeLayerKey,
  };
}

function selectInitialSlideshowCover(initialCovers: string[], index: number) {
  if (initialCovers.length === 0) {
    return '';
  }

  return initialCovers[index % initialCovers.length];
}

function selectReusableSlideshowCover(rotation: SlideshowRotationState) {
  return rotation.previousCover || selectInitialSlideshowCover(rotation.initialCovers, rotation.nextInitialCoverIndex);
}
