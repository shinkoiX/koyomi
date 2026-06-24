import type {RefObject} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import type {CachedChapterEntry} from '@/features/reader/models/readerChapterCache';

export interface ReaderVerticalPageTurnProps {
  bookId: string;
  chapterCacheVersion: number;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
  contentContainerRef: RefObject<HTMLDivElement | null>;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  nextChapterId: string | null;
  onNextChapter: () => void;
  onPreviousChapter: () => void;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  onReaderProgressChange: () => void;
  onShowReaderUI: () => void;
  pagePosition: 'first' | 'last' | 'keep';
  previousChapterId: string | null;
  readerAppearanceSettings: ReaderAppearanceSettings;
  readerRef: RefObject<HTMLDivElement | null>;
  showReaderUI: boolean;
}
