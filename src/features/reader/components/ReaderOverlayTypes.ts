import type {RefObject, UIEvent} from 'react';

import type {ReaderVolumeItem, TocChapter} from '@/features/library/models/types';
import type {
  ReaderAppearanceSettingKey,
  ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import type {CachedChapterEntry} from '@/features/reader/models/readerChapterCache';
import type {ReaderPagePosition} from '@/features/reader/models/readerPageFlow';

export interface ReaderOverlayProps {
  activeBook: {id?: string; title: string} | null;
  bookId: string;
  chapterCacheVersion: number;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
  chapters: TocChapter[];
  error: string | null;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  hasToc?: boolean;
  horizontalPagePosition: ReaderPagePosition;
  isOpen: boolean;
  isLoading: boolean;
  isPageTurnMode: boolean;
  isRestoringProgress: boolean;
  isVerticalPageTurnMode: boolean;
  isSettingsOpen: boolean;
  isTocOpen: boolean;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  nextChapterId: string | null;
  readerRef: RefObject<HTMLDivElement | null>;
  readerAppearanceEditorSettings: ReaderAppearanceSettings;
  readerAppearanceScope: ReaderAppearanceScope;
  readerAppearanceSettings: ReaderAppearanceSettings;
  previousChapterId: string | null;
  showReaderUI: boolean;
  showReaderAppearanceScopeSelector?: boolean;
  onReaderActivity: () => void;
  onCloseReader: () => void;
  onCloseSettings: () => void;
  onCloseToc: () => void;
  onBookEnd?: () => void;
  onBookStart?: () => void;
  onNextChapter: () => void;
  onOpenSettings: () => void;
  onOpenToc: () => void;
  onPreviousChapter: () => void;
  onReaderScroll: (event: UIEvent<HTMLDivElement>) => void;
  onReaderProgressChange: () => void;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  onResetReaderAppearanceSettings: () => void;
  onRetry: () => void;
  onSelectChapter: (chapterId: string) => void;
  onSelectVolume?: (volumeId: string) => void;
  onShowReaderUI: () => void;
  onUpdateReaderAppearanceScope: (scope: ReaderAppearanceScope) => void;
  onUpdateReaderAppearanceSetting: <K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) => void;
  verticalPagePosition: ReaderPagePosition;
  volumes?: ReaderVolumeItem[];
}
