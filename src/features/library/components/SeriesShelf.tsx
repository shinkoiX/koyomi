import {useLayoutEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {SeriesBook, SeriesSelection} from '@shared/library/bookNavigation.js';
import type {BookChapter, MangaVolumeItemActions} from '../models/types';
import {warmBookRouteData} from '@/app/router/catalogRoutePreload';
import {messages} from '@/i18n';
import {MangaVolumeCard, SeriesCoverCard} from './SeriesCoverCard';

interface SeriesShelfProps {
  volumes: BookChapter[];
  series: SeriesSelection<BookChapter | SeriesBook>;
  actions: MangaVolumeItemActions;
  onSelectVolume: (id: string) => void;
  onSelectSeriesBook: (id: string) => void;
}

export function SeriesShelf({volumes, series, actions, onSelectVolume, onSelectSeriesBook}: SeriesShelfProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({start: true, end: true});
  const {items, currentIndex} = series;
  const currentId = items[currentIndex].id;
  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    function update() {
      setEdges({start: row.scrollLeft < 2, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2});
    }
    function positionCurrent() {
      const first = row.children[0] as HTMLElement;
      const second = row.children[1] as HTMLElement;
      const stride = second.offsetLeft - first.offsetLeft;
      const visibleCount = Math.floor((row.clientWidth + stride - first.offsetWidth) / stride);
      const leading = Math.floor(visibleCount / 3);
      row.scrollLeft = Math.max(0, currentIndex - leading) * stride;
      update();
    }
    const observer = new ResizeObserver(positionCurrent);
    observer.observe(row);
    row.addEventListener('scroll', update);
    positionCurrent();
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', update);
    };
  }, [currentId, currentIndex, items.length]);
  function scroll(sign: number) {
    const row = ref.current;
    row.scrollBy({left: sign * row.clientWidth * 0.85, behavior: 'smooth'});
  }
  return (
    <section className="min-w-0 border-t border-border-subtle pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-fg-primary">{messages.book.series}</h2>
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
      <div ref={ref} className="relative flex snap-x gap-3 overflow-x-auto overscroll-x-contain pb-3 md:gap-5">
        {items.map((item, index) => (
          <div
            key={item.id}
            className="w-24 shrink-0 snap-start sm:w-28 lg:w-32"
            onPointerEnter={'order' in item || index === currentIndex ? undefined : () => warmBookRouteData(item.id)}
          >
            {'order' in item ? (
              <MangaVolumeCard
                actions={actions}
                current={index === currentIndex}
                onSelect={onSelectVolume}
                volume={item}
                volumes={volumes}
              />
            ) : (
              <SeriesCoverCard current={index === currentIndex} item={item} onSelect={onSelectSeriesBook} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
