import {useLayoutEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {SeriesBook} from '@shared/library/bookNavigation.js';
import {CoverImage} from '@/components/shared/CoverImage';
import type {BookChapter, MangaVolumeItemActions} from '../models/types';
import {messages} from '@/i18n';
import {BookCompletionBadge} from './BookCompletionBadge';
import {BookContentViewToggle, type BookContentView} from './BookContentViewToggle';
import {VolumeCover} from './VolumeCover';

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
  const [view, setView] = useState<BookContentView>('covers');
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({start: true, end: true});
  const items = siblings.length ? siblings : series;
  const list = view === 'list';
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
  }, [items.length, view]);
  function scroll(sign: number) {
    const row = ref.current;
    row.scrollBy({left: sign * row.clientWidth * 0.85, behavior: 'smooth'});
  }
  if (!items.length) return null;
  return (
    <section className="min-w-0 border-t border-border-subtle pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-fg-primary">{messages.book.moreInSeries}</h2>
        <div className="flex items-center gap-2">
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
          <BookContentViewToggle onChange={setView} value={view} />
        </div>
      </div>
      <div ref={ref} className="flex snap-x gap-3 overflow-x-auto overscroll-x-contain pb-3 md:gap-5">
        {items.map((item: BookChapter | SeriesBook) => {
          const volume = 'order' in item ? item : null;
          const position = 'position' in item ? item.position : undefined;
          const label = position == null ? item.title : `${messages.book.volumeLabel} ${position}`;
          const card = (
            <button
              className={`group w-full text-left ${list ? 'flex items-center gap-3 rounded-xl bg-surface-muted p-2' : 'block'}`}
              onClick={() => volume ? onSelectVolume(item.id) : onSelectSeriesBook(item.id)}
              title={item.title}
              type="button"
            >
              <span className={`relative block aspect-[2/3] shrink-0 overflow-hidden rounded-md ${list ? 'w-12' : 'w-full'}`}>
                <CoverImage cover={item.coverThumbnail} imageClassName="h-full w-full object-cover" title={item.title} />
                {volume?.isCompleted && <BookCompletionBadge className="absolute left-1 top-1" />}
              </span>
              <span className={`block min-w-0 ${list ? 'pr-7' : 'mt-2'}`}>
                <span className="line-clamp-2 break-words text-sm font-semibold text-fg-primary group-hover:text-accent">{label}</span>
                {list && position != null && <span className="mt-0.5 block truncate text-xs text-fg-secondary">{item.title}</span>}
                {volume?.pageCount != null && <span className="text-xs text-fg-secondary">{messages.book.pageCount(volume.pageCount)}</span>}
              </span>
            </button>
          );
          return (
            <div key={item.id} className={`shrink-0 snap-start ${list ? 'w-56' : 'w-24 sm:w-28 lg:w-32'}`}>
              {volume ? <VolumeCover actions={actions} volume={volume} volumes={volumes} view={view}>{card}</VolumeCover> : card}
            </div>
          );
        })}
      </div>
    </section>
  );
}
