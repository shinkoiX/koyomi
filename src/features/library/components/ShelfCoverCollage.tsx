import {useCallback} from 'react';

import {CoverCollage} from '@/components/shared/CoverCollage';
import {libraryGateway} from '@/services/library/libraryGateway';

interface ShelfCoverCollageProps {
  className: string;
  cover?: string;
  covers?: string[];
  shelfId: string;
  title: string;
  variant?: 'portrait' | 'landscape';
}

export function ShelfCoverCollage({
  className,
  cover,
  covers,
  shelfId,
  title,
  variant,
}: ShelfCoverCollageProps) {
  const loadNextCovers = useCallback(async (count: number, excludedCovers: string[]) => {
    const batch = await libraryGateway.getShelfCoverPreviewBatch(shelfId, {count, excludedCovers});
    return batch.covers;
  }, [shelfId]);

  return (
    <CoverCollage
      className={className}
      cover={cover}
      covers={covers}
      loadNextCovers={loadNextCovers}
      title={title}
      variant={variant}
    />
  );
}
