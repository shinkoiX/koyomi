import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {CoverImage} from './CoverImage';

const gridCoverCount = 4;
const initialCollageCoverCount = gridCoverCount * 2;
const gridRotationIntervalMs = 12000;

interface CoverCollageProps {
  className: string;
  cover?: string;
  covers?: string[];
  loadNextCovers?: (count: number, excludedCovers: string[]) => Promise<string[]>;
  title: string;
  variant?: 'portrait' | 'landscape';
}

export function CoverCollage({
  className,
  cover = '',
  covers = [],
  loadNextCovers,
  title,
}: CoverCollageProps) {
  const previewCovers = useMemo(() => normalizePreviewCovers(covers, cover), [cover, covers]);
  const initialRounds = useMemo(() => toGridCoverRounds(previewCovers), [previewCovers]);
  const initialRoundsKey = useMemo(() => initialRounds.map((round) => round.join('|')).join('::'), [initialRounds]);
  const [rotation, setRotation] = useState(() => createGridRotationState(initialRounds));
  const loadNextCoversRef = useRef(loadNextCovers);
  const rotationRef = useRef(rotation);

  useEffect(() => {
    loadNextCoversRef.current = loadNextCovers;
  }, [loadNextCovers]);

  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);

  useEffect(() => {
    const nextRotation = createGridRotationState(initialRounds);
    rotationRef.current = nextRotation;
    setRotation(nextRotation);
  }, [initialRounds, initialRoundsKey]);

  const requestNextCovers = useCallback((excludedCovers: string[]) => {
    const coverLoader = loadNextCoversRef.current;

    if (!coverLoader) {
      return;
    }

    void coverLoader(gridCoverCount, excludedCovers)
      .then((nextCovers) => {
        const nextRound = toGridCoverRound(nextCovers);

        if (nextRound.length === 0) {
          return;
        }

        setRotation((currentRotation) => {
          const updatedRotation = currentRotation.nextRound.length > 0
            ? currentRotation
            : {
              ...currentRotation,
              layerKeySeed: currentRotation.layerKeySeed + 1,
              nextLayerKey: `loaded-${currentRotation.layerKeySeed}`,
              nextRound,
            };
          rotationRef.current = updatedRotation;
          return updatedRotation;
        });
      })
      .catch(() => {
        setRotation((currentRotation) => {
          const updatedRotation = currentRotation.nextRound.length > 0
            ? currentRotation
            : {
              ...currentRotation,
              layerKeySeed: currentRotation.layerKeySeed + 1,
              nextLayerKey: `reuse-${currentRotation.layerKeySeed}`,
              nextRound: selectReusableGridRound(currentRotation),
            };
          rotationRef.current = updatedRotation;
          return updatedRotation;
        });
      });
  }, []);

  useEffect(() => {
    if (initialRounds.length < 2) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const nextRotation = rotateGridCovers(rotationRef.current, loadNextCoversRef.current !== undefined);
      rotationRef.current = nextRotation;
      setRotation(nextRotation);
      requestNextCovers(getRecentGridCovers(nextRotation));
    }, gridRotationIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [initialRounds.length, requestNextCovers]);

  if (previewCovers.length < 2) {
    return (
        <CoverImage
          cover={previewCovers[0] ?? ''}
          imageClassName={className}
          loading="eager"
          title={title}
        />
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface-muted ${className}`.trim()}>
      {rotation.previousRound.length > 0 ? (
        <CoverGridPage
          key={rotation.previousLayerKey}
          covers={rotation.previousRound}
          isActive={false}
          title={title}
        />
      ) : null}
      <CoverGridPage
        key={rotation.activeLayerKey}
        covers={rotation.activeRound}
        isActive
        title={title}
      />
      {rotation.nextRound.length > 0 ? (
        <CoverGridPage
          key={rotation.nextLayerKey}
          covers={rotation.nextRound}
          isActive={false}
          title={title}
        />
      ) : null}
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
  key?: string;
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
            loading="eager"
            title={`${title} ${index + 1}`}
          />
        </div>
      ))}
    </div>
  );
}

function normalizePreviewCovers(covers: string[], cover: string) {
  const values = covers.length > 0 ? covers : [cover];
  const previewCovers: string[] = [];

  for (const value of values) {
    const normalizedValue = value.trim();

    if (normalizedValue && !previewCovers.includes(normalizedValue)) {
      previewCovers.push(normalizedValue);
    }

    if (previewCovers.length === initialCollageCoverCount) {
      break;
    }
  }

  return previewCovers;
}

interface GridRotationState {
  activeLayerKey: string;
  activeRound: string[];
  initialRounds: string[][];
  layerKeySeed: number;
  nextLayerKey: string;
  nextInitialRoundIndex: number;
  nextRound: string[];
  previousLayerKey: string;
  previousRound: string[];
}

function createGridRotationState(initialRounds: string[][]): GridRotationState {
  return {
    activeLayerKey: 'initial-0',
    activeRound: initialRounds[0] ?? [],
    initialRounds,
    layerKeySeed: initialRounds.length,
    nextLayerKey: 'initial-1',
    nextInitialRoundIndex: 2,
    nextRound: initialRounds[1] ?? [],
    previousLayerKey: '',
    previousRound: [],
  };
}

function rotateGridCovers(rotation: GridRotationState, shouldLoadNextRound: boolean): GridRotationState {
  const nextRound = rotation.nextRound.length > 0
    ? rotation.nextRound
    : selectReusableGridRound(rotation);
  const nextInitialRoundIndex = rotation.nextInitialRoundIndex + 1;

  return {
    ...rotation,
    activeLayerKey: rotation.nextLayerKey || `reuse-active-${rotation.layerKeySeed}`,
    activeRound: nextRound,
    layerKeySeed: shouldLoadNextRound ? rotation.layerKeySeed : rotation.layerKeySeed + 1,
    nextLayerKey: shouldLoadNextRound ? '' : `cycle-${rotation.nextInitialRoundIndex}`,
    nextInitialRoundIndex,
    nextRound: shouldLoadNextRound ? [] : selectInitialGridRound(rotation.initialRounds, nextInitialRoundIndex),
    previousLayerKey: rotation.activeLayerKey,
    previousRound: rotation.activeRound,
  };
}

function toGridCoverRounds(covers: string[]) {
  const rounds: string[][] = [];

  for (let index = 0; index < covers.length; index += gridCoverCount) {
    rounds.push(toGridCoverRound(covers.slice(index, index + gridCoverCount)));
  }

  return rounds;
}

function toGridCoverRound(covers: string[]) {
  const normalizedCovers = normalizePreviewCovers(covers, '');

  if (normalizedCovers.length === 0) {
    return [];
  }

  return Array.from(
    {length: gridCoverCount},
    (_, index) => normalizedCovers[index % normalizedCovers.length],
  );
}

function selectInitialGridRound(initialRounds: string[][], index: number) {
  if (initialRounds.length === 0) {
    return [];
  }

  return initialRounds[index % initialRounds.length];
}

function selectReusableGridRound(rotation: GridRotationState) {
  return rotation.previousRound.length > 0
    ? rotation.previousRound
    : selectInitialGridRound(rotation.initialRounds, rotation.nextInitialRoundIndex);
}

function getRecentGridCovers(rotation: GridRotationState) {
  return dedupeCovers([...rotation.previousRound, ...rotation.activeRound]);
}

function dedupeCovers(covers: string[]) {
  const uniqueCovers: string[] = [];

  for (const cover of covers) {
    if (cover && !uniqueCovers.includes(cover)) {
      uniqueCovers.push(cover);
    }
  }

  return uniqueCovers;
}
