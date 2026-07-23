import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {CoverImage} from './CoverImage';

const collageRotationIntervalMs = 12000;

export interface CoverCollageFrame {
  cover: string;
  covers: string[];
}

interface CoverCollageProps extends CoverCollageFrame {
  className: string;
  hasRotation?: boolean;
  loadNextCover?: (excludedCovers: string[]) => Promise<CoverCollageFrame>;
  title: string;
}

export function CoverCollage({
  className,
  cover,
  covers,
  hasRotation = false,
  loadNextCover,
  title,
}: CoverCollageProps) {
  const initialFrame = useMemo(
    () => normalizeCollageFrame({cover, covers}),
    [cover, covers],
  );
  const initialFrameKey = useMemo(
    () => getCollageFrameKey(initialFrame),
    [initialFrame],
  );
  const [rotation, setRotation] = useState(() => createCollageRotation(initialFrame));
  const loadNextCoverRef = useRef(loadNextCover);
  const loadingNextCoverRef = useRef(false);
  const rotationGenerationRef = useRef(0);
  const rotationRef = useRef(rotation);

  useEffect(() => {
    loadNextCoverRef.current = loadNextCover;
  }, [loadNextCover]);

  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);

  useEffect(() => {
    const nextRotation = createCollageRotation(initialFrame);
    loadingNextCoverRef.current = false;
    rotationGenerationRef.current += 1;
    rotationRef.current = nextRotation;
    setRotation(nextRotation);
  }, [initialFrame, initialFrameKey]);

  const requestNextCover = useCallback((excludedCovers: string[]) => {
    const coverLoader = loadNextCoverRef.current;

    if (!coverLoader || loadingNextCoverRef.current) {
      return;
    }

    const requestGeneration = rotationGenerationRef.current;
    loadingNextCoverRef.current = true;
    void coverLoader(excludedCovers)
      .then((nextFrameValue) => {
        if (rotationGenerationRef.current !== requestGeneration) {
          return;
        }

        const nextFrame = normalizeCollageFrame(nextFrameValue);

        if (!nextFrame.cover) {
          return;
        }

        setRotation((currentRotation) => {
          if (currentRotation.nextFrame.cover) {
            return currentRotation;
          }

          const updatedRotation = {
            ...currentRotation,
            layerKeySeed: currentRotation.layerKeySeed + 1,
            nextFrame,
            nextLayerKey: `loaded-${currentRotation.layerKeySeed}`,
          };
          rotationRef.current = updatedRotation;
          return updatedRotation;
        });
      })
      .catch(() => {
        if (rotationGenerationRef.current !== requestGeneration) {
          return;
        }

        setRotation((currentRotation) => {
          if (currentRotation.nextFrame.cover) {
            return currentRotation;
          }

          const updatedRotation = {
            ...currentRotation,
            layerKeySeed: currentRotation.layerKeySeed + 1,
            nextFrame: selectReusableCollageFrame(currentRotation),
            nextLayerKey: `reuse-${currentRotation.layerKeySeed}`,
          };
          rotationRef.current = updatedRotation;
          return updatedRotation;
        });
      })
      .finally(() => {
        if (rotationGenerationRef.current === requestGeneration) {
          loadingNextCoverRef.current = false;
        }
      });
  }, []);

  useEffect(() => {
    if (!hasRotation || !initialFrame.cover) {
      return;
    }

    requestNextCover(initialFrame.covers);
    const intervalId = window.setInterval(() => {
      const currentRotation = rotationRef.current;

      if (!currentRotation.nextFrame.cover) {
        requestNextCover(getRecentCollageCovers(currentRotation));
        return;
      }

      const nextRotation = rotateCollage(currentRotation);
      rotationRef.current = nextRotation;
      setRotation(nextRotation);
      requestNextCover(getRecentCollageCovers(nextRotation));
    }, collageRotationIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [hasRotation, initialFrame.cover, initialFrame.covers, requestNextCover]);

  if (initialFrame.covers.length < 2) {
    return (
      <CoverImage
        cover={initialFrame.cover}
        imageClassName={className}
        title={title}
      />
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface-muted ${className}`.trim()}>
      {rotation.previousFrame.cover ? (
        <CollageLayer
          key={rotation.previousLayerKey}
          cover={rotation.previousFrame.cover}
          isActive={false}
          title={title}
        />
      ) : null}
      <CollageLayer
        key={rotation.activeLayerKey}
        cover={rotation.activeFrame.cover}
        isActive
        title={title}
      />
      {rotation.nextFrame.cover ? (
        <CollageLayer
          key={rotation.nextLayerKey}
          cover={rotation.nextFrame.cover}
          isActive={false}
          title={title}
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-overlay/8 via-transparent to-surface/5" />
    </div>
  );
}

function CollageLayer({
  cover,
  isActive,
  title,
}: {
  cover: string;
  isActive: boolean;
  key?: string;
  title: string;
}) {
  return (
    <div
      className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out ${
        isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <CoverImage
        cover={cover}
        imageClassName="h-full w-full"
        title={title}
      />
    </div>
  );
}

interface CollageRotation {
  activeFrame: CoverCollageFrame;
  activeLayerKey: string;
  layerKeySeed: number;
  nextFrame: CoverCollageFrame;
  nextLayerKey: string;
  previousFrame: CoverCollageFrame;
  previousLayerKey: string;
}

function createCollageRotation(initialFrame: CoverCollageFrame): CollageRotation {
  return {
    activeFrame: initialFrame,
    activeLayerKey: 'initial',
    layerKeySeed: 1,
    nextFrame: emptyCollageFrame,
    nextLayerKey: '',
    previousFrame: emptyCollageFrame,
    previousLayerKey: '',
  };
}

function rotateCollage(rotation: CollageRotation): CollageRotation {
  return {
    ...rotation,
    activeFrame: rotation.nextFrame,
    activeLayerKey: rotation.nextLayerKey,
    nextFrame: emptyCollageFrame,
    nextLayerKey: '',
    previousFrame: rotation.activeFrame,
    previousLayerKey: rotation.activeLayerKey,
  };
}

function selectReusableCollageFrame(rotation: CollageRotation) {
  return rotation.previousFrame.cover
    ? rotation.previousFrame
    : rotation.activeFrame;
}

function getRecentCollageCovers(rotation: CollageRotation) {
  return dedupeCovers([
    ...rotation.previousFrame.covers,
    ...rotation.activeFrame.covers,
  ]);
}

function normalizeCollageFrame(frame: CoverCollageFrame): CoverCollageFrame {
  return {
    cover: frame.cover.trim(),
    covers: dedupeCovers(frame.covers),
  };
}

function getCollageFrameKey(frame: CoverCollageFrame) {
  return `${frame.cover}::${frame.covers.join('|')}`;
}

function dedupeCovers(covers: string[]) {
  const uniqueCovers: string[] = [];

  for (const cover of covers) {
    const normalizedCover = cover.trim();

    if (normalizedCover && !uniqueCovers.includes(normalizedCover)) {
      uniqueCovers.push(normalizedCover);
    }
  }

  return uniqueCovers;
}

const emptyCollageFrame: CoverCollageFrame = {cover: '', covers: []};
