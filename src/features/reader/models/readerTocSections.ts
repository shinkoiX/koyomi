import type {SeriesBook} from '@shared/library/bookNavigation.js';
import type {BookChapter, ReaderVolumeItem, TocChapter} from '@/features/library/models/readerTypes';

export type ReaderTocTab = 'contents' | 'volumes';

export interface ReaderTocState {
  defaultTab: ReaderTocTab;
  displayChapters: TocChapter[];
  hasTabs: boolean;
  hasToc: boolean;
  hasVolumes: boolean;
}

export function resolveReaderTocState(input: {
  chapters: TocChapter[];
  hasExplicitToc: boolean;
  volumes: ReaderVolumeItem[];
}): ReaderTocState {
  const hasToc = input.hasExplicitToc && input.chapters.length > 0;
  const hasVolumes = input.volumes.length > 1;
  const hasTabs = hasToc && hasVolumes;
  const defaultTab: ReaderTocTab = hasToc ? 'contents' : hasVolumes ? 'volumes' : 'contents';
  const displayChapters = hasToc ? input.chapters : hasVolumes ? [] : input.chapters;

  return {
    defaultTab,
    displayChapters,
    hasTabs,
    hasToc,
    hasVolumes,
  };
}

export function toSeriesVolumeItems(
  series: SeriesBook[] | undefined,
  currentBookId: string,
  formatVolumeNumber: (number: number) => string,
): ReaderVolumeItem[] {
  if (!series || series.length <= 1) {
    return [];
  }

  return series.map((item) => {
    const number = item.volume?.number;
    const title = number != null
      ? formatVolumeNumber(number)
      : item.volume?.subtitle || item.title;
    const subtitle = number != null ? item.volume?.subtitle : undefined;

    return {
      id: item.id,
      title,
      ...(subtitle ? {subtitle} : {}),
      ...(item.coverThumbnail ? {coverThumbnail: item.coverThumbnail} : {}),
      isActive: item.id === currentBookId,
    };
  });
}

export function toInBookVolumeItems(
  volumes: BookChapter[] | undefined,
  selectedVolumeId: string | undefined,
  formatVolumeNumber: (number: number) => string,
  formatPageCount: (count: number) => string,
): ReaderVolumeItem[] {
  if (!volumes || volumes.length <= 1) {
    return [];
  }

  return volumes.map((volume) => {
    const number = volume.volume?.number;
    const title = number != null
      ? formatVolumeNumber(number)
      : volume.volume?.subtitle || volume.title;
    const subtitle = number != null ? volume.volume?.subtitle : undefined;

    return {
      id: volume.id,
      title,
      ...(subtitle ? {subtitle} : {}),
      ...(volume.pageCount != null ? {detail: formatPageCount(volume.pageCount)} : {}),
      ...(volume.coverThumbnail ? {coverThumbnail: volume.coverThumbnail} : {}),
      isActive: volume.id === selectedVolumeId,
    };
  });
}
