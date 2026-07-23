import {useCallback} from 'react';

import {
  CoverCollage,
  type CoverCollageFrame,
} from '@/components/shared/CoverCollage';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {ShelfCoverCollageVariant} from '@/features/library/models/types';

interface ShelfCoverCollageProps {
  className: string;
  cover?: string;
  covers?: string[];
  hasRotation?: boolean;
  shelfId: string;
  title: string;
  variant?: ShelfCoverCollageVariant;
}

export function ShelfCoverCollage({
  className,
  cover,
  covers,
  hasRotation,
  shelfId,
  title,
  variant = 'portrait',
}: ShelfCoverCollageProps) {
  const loadNextCover = useCallback(async (excludedCovers: string[]): Promise<CoverCollageFrame> =>
    libraryGateway.getShelfCoverCollage(shelfId, {excludedCovers, variant}),
  [shelfId, variant]);

  return (
    <CoverCollage
      className={className}
      cover={cover ?? ''}
      covers={covers ?? []}
      hasRotation={hasRotation}
      loadNextCover={loadNextCover}
      title={title}
    />
  );
}
