import type {RefObject} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import type {CachedChapterEntry} from '@/features/reader/models/readerChapterCache';
import type {
  ReaderPageFlow,
  ReaderPagePosition,
} from '@/features/reader/models/readerPageFlow';
import type {ReaderTouchSelectionController} from './useReaderTouchSelection';

export interface ReaderPageTurnProps {
  bookId: string;
  chapterCacheVersion: number;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
  contentContainerRef: RefObject<HTMLDivElement | null>;
  flow: ReaderPageFlow;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  isRestoringProgress: boolean;
  nextChapterId: string | null;
  onBookEnd?: () => void;
  onBookStart?: () => void;
  onNextChapter: () => void;
  onPreviousChapter: () => void;
  onReaderActivity: () => void;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  onReaderProgressChange: () => void;
  onShowReaderUI: () => void;
  pagePosition: ReaderPagePosition;
  previousChapterId: string | null;
  readerAppearanceSettings: ReaderAppearanceSettings;
  readerRef: RefObject<HTMLDivElement | null>;
  showReaderUI: boolean;
  touchSelection: ReaderTouchSelectionController;
}
