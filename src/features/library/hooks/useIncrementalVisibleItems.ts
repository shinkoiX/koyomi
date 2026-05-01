import {useEffect, useMemo, useRef, useState, type RefObject} from 'react';

interface IncrementalVisibleItemsOptions<T> {
  incrementCount: number;
  initialCount: number;
  items: T[];
  rootRef?: RefObject<Element | null>;
  resetKey: string;
}

export function useIncrementalVisibleItems<T>({
  incrementCount,
  initialCount,
  items,
  rootRef,
  resetKey,
}: IncrementalVisibleItemsOptions<T>) {
  const [visibleCount, setVisibleCount] = useState(initialCount);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = visibleCount < items.length;

  useEffect(() => {
    setVisibleCount(initialCount);
  }, [initialCount, resetKey]);

  useEffect(() => {
    setVisibleCount((currentCount) => Math.min(currentCount, Math.max(items.length, initialCount)));
  }, [initialCount, items.length]);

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

        setVisibleCount((currentCount) => Math.min(items.length, currentCount + incrementCount));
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
  }, [hasMore, incrementCount, items.length, rootRef, visibleCount]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);

  return {
    hasMore,
    sentinelRef,
    visibleItems,
  };
}
