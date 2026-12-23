import type {NavigationEntry, ReadingTarget} from '@shared/library/bookNavigation.js';
import type {MangaReaderPayload, TocChapter} from '@/features/library/models/readerTypes';

export function mangaDirectory(reader: MangaReaderPayload | null, sourcePage: number) {
  const entries: TocChapter[] = [];
  const targets = new Map<string, NavigationEntry>();
  for (const volume of reader?.volumes ?? []) {
    const selected = volume.id === reader?.selectedVolumeId;
    const chapters = volume.navigation ?? [];
    const current = chapters.filter((item) => item.index <= sourcePage).at(-1);
    if (!chapters.length) {
      entries.push({id: volume.id, title: volume.title, isActive: selected, pageCount: volume.pageCount});
      continue;
    }
    for (const item of chapters) {
      const id = volume.id + ':' + item.index;
      targets.set(id, item);
      entries.push({id, majorTitle: volume.title, title: item.title, isActive: selected && item === current});
    }
  }
  return {entries, targets};
}

export function sourceOffset(side: ReadingTarget['side'], direction: 'leftToRight' | 'rightToLeft') {
  return Number(side !== undefined && (side === 'left') === (direction === 'rightToLeft'));
}

export function anchoredSource(reader: MangaReaderPayload, page: number, preferred?: ReadingTarget | null) {
  const indexes = reader.pages[page]?.sourcePageIndexes;
  if (preferred?.chapterId === reader.selectedVolumeId && indexes?.includes(preferred.index)) return preferred.index;
  return indexes?.[0] ?? page;
}
