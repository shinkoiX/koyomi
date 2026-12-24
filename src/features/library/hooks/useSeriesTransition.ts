import {useLayoutEffect, useRef} from 'react';

import {seriesDirection, type SeriesSelection} from '@shared/library/bookNavigation.js';
import {designTokens} from '@/theme/tokens';

type Selection = SeriesSelection<{id: string}>;

export function useSeriesTransition(series: Selection | undefined, bookId: string | undefined) {
  const targetId = series?.items[series.currentIndex].id ?? bookId;
  const detailRef = useRef<HTMLDivElement>(null);
  const previous = useRef<Selection | undefined>(undefined);
  const active = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const detail = detailRef.current;
    // A novel may still be loading. Keep the outgoing order until the detail is mounted.
    if (!detail || !targetId) return;

    const direction = seriesDirection(previous.current, targetId);
    previous.current = series;
    if (!direction || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    active.current?.cancel();
    active.current = detail.animate([
      {opacity: 0.25, transform: `translateX(${direction * designTokens.sizesDp.seriesTransitionOffset}px)`},
      {opacity: 1, transform: 'translateX(0)'},
    ], {duration: designTokens.durationsMs.component, easing: 'cubic-bezier(0, 0, 0.2, 1)'});
  }, [series, targetId]);

  return detailRef;
}
