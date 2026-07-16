import {useEffect, useMemo, useRef, useState, type RefObject} from 'react';

import {
  readIncrementalVisibleItemCount,
  writeIncrementalVisibleItemCount,
} from '@/features/library/models/incrementalVisibleItemsState';

interface IncrementalVisibleItemsOptions<T> {
  incrementCount: number;
  initialCount: number;
  isLoadingMore?: boolean;
  items: T[];
  onLoadMore?: () => void;
  rootRef?: RefObject<Element | null>;
  serverHasMore?: boolean;
  stateKey: string;
  resetKey: string;
}

export function useIncrementalVisibleItems<T>({
  incrementCount,
  initialCount,
  isLoadingMore = false,
  items,
  onLoadMore,
  rootRef,
  serverHasMore = false,
  stateKey,
  resetKey,
}: IncrementalVisibleItemsOptions<T>) {
  const [visibleCount, setVisibleCount] = useState(
    () => readIncrementalVisibleItemCount(stateKey) ?? initialCount,
  );
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasLocalMore = visibleCount < items.length;
  const hasMore = hasLocalMore || serverHasMore;

  useEffect(() => {
    const retainedVisibleCount = readIncrementalVisibleItemCount(stateKey) ?? initialCount;

    setVisibleCount(Math.min(
      Math.max(retainedVisibleCount, initialCount),
      Math.max(items.length, initialCount),
    ));
  }, [initialCount, items.length, resetKey, stateKey]);

  useEffect(() => {
    setVisibleCount((currentCount) => Math.min(currentCount, Math.max(items.length, initialCount)));
  }, [initialCount, items.length]);

  useEffect(() => {
    writeIncrementalVisibleItemCount(stateKey, visibleCount);
  }, [stateKey, visibleCount]);

  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel || !hasMore) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return;
        }

        if (hasLocalMore) {
          setVisibleCount((currentCount) => Math.min(items.length, currentCount + incrementCount));
          return;
        }

        if (serverHasMore && !isLoadingMore) {
          onLoadMore?.();
        }
      },
      {
        root: rootRef?.current ?? null,
        rootMargin: '240px',
      },
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [hasLocalMore, hasMore, incrementCount, isLoadingMore, items.length, onLoadMore, rootRef, serverHasMore, visibleCount]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);

  return {
    hasMore,
    sentinelRef,
    visibleItems,
  };
}
