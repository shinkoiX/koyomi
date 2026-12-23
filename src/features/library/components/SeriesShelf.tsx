import {useLayoutEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {SeriesBook} from '@shared/library/bookNavigation.js';
import type {BookChapter, MangaVolumeItemActions} from '../models/types';
import {messages} from '@/i18n';
import {MangaVolumeCard, SeriesCoverCard} from './SeriesCoverCard';

interface SeriesShelfProps {
  key?: string;
  volumes: BookChapter[];
  siblings: BookChapter[];
  series: SeriesBook[];
  actions: MangaVolumeItemActions;
  onSelectVolume: (id: string) => void;
  onSelectSeriesBook: (id: string) => void;
}

export function SeriesShelf({volumes, siblings, series, actions, onSelectVolume, onSelectSeriesBook}: SeriesShelfProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({start: true, end: true});
  const items = siblings.length ? siblings : series;
  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    function update() {
      setEdges({start: row.scrollLeft < 2, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2});
    }
    row.scrollLeft = 0;
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener('scroll', update);
    update();
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', update);
    };
  }, [items.length]);
  function scroll(sign: number) {
    const row = ref.current;
    row.scrollBy({left: sign * row.clientWidth * 0.85, behavior: 'smooth'});
  }
  if (!items.length) return null;
  return (
    <section className="min-w-0 border-t border-border-subtle pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-fg-primary">{messages.book.moreInSeries}</h2>
        {(!edges.start || !edges.end) && (
          <div className="hidden gap-1 md:flex">
            {[-1, 1].map((sign) => {
              const Icon = sign < 0 ? ChevronLeft : ChevronRight;
              return (
                <button
                  aria-label={sign < 0 ? messages.book.scrollBack : messages.book.scrollForward}
                  className="rounded-full p-2 text-fg-secondary hover:bg-surface-muted disabled:opacity-30"
                  disabled={sign < 0 ? edges.start : edges.end}
                  key={sign}
                  onClick={() => scroll(sign)}
                  type="button"
                ><Icon className="h-5 w-5" /></button>
              );
            })}
          </div>
        )}
      </div>
      <div ref={ref} className="flex snap-x gap-3 overflow-x-auto overscroll-x-contain pb-3 md:gap-5">
        {items.map((item: BookChapter | SeriesBook) => (
          <div key={item.id} className="w-24 shrink-0 snap-start sm:w-28 lg:w-32">
            {'order' in item ? (
              <MangaVolumeCard actions={actions} onSelect={onSelectVolume} volume={item} volumes={volumes} />
            ) : (
              <SeriesCoverCard item={item} onSelect={onSelectSeriesBook} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
