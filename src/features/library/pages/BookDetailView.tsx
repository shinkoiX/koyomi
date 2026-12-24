import {type RefObject, useState} from 'react';

import {ArrowLeft} from 'lucide-react';

import type {NavigationEntry, ReadingTarget, SeriesBook, SeriesSelection} from '@shared/library/bookNavigation.js';
import {SeriesShelf} from '@/features/library/components/SeriesShelf';
import {BookContentSection} from '@/features/library/components/BookContentSection';
import {BookDeleteDialog} from '@/features/library/components/BookDeleteDialog';
import {BookDetailHero} from '@/features/library/components/BookDetailHero';
import type {BookContentLabels} from '@/features/library/models/bookContentLabels';
import type {
  BookChapter,
  LibraryBook,
  MangaVolumeItemActions,
} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface BookDetailViewProps {
  detailRef: RefObject<HTMLDivElement | null>;
  book: LibraryBook;
  chapters: BookChapter[];
  navigation?: NavigationEntry[];
  volume?: BookChapter;
  canResume: boolean;
  series?: SeriesSelection<BookChapter | SeriesBook>;
  onSelectSeriesBook: (id: string) => void;
  onSelectVolume: (id: string) => void;
  chapterError: string | null;
  contentLabels: BookContentLabels;
  deleteError: string | null;
  isChapterLoading: boolean;
  isCompletedPending: boolean;
  isDeletingBook: boolean;
  isFavorite: boolean;
  isFavoritePending: boolean;
  mangaVolumeActions: MangaVolumeItemActions;
  onBack: () => void;
  onDeleteBook: (options: {deleteSourceFiles: boolean}) => Promise<void> | void;
  onRetryChapters: () => void;
  onSelectChapter: (target: ReadingTarget) => void;
  onStartReading: () => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
}

export function BookDetailView(props: BookDetailViewProps) {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  return (
    <>
      <div ref={props.detailRef} className="min-w-0 space-y-7 md:space-y-9">
        <div>
          <button
            className={`group mb-8 flex items-center gap-2 text-sm font-semibold transition-colors hover:text-fg-primary ${themeClasses.textSecondary}`}
            onClick={props.onBack}
            type="button"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            {messages.common.back}
          </button>
          <BookDetailHero
            {...props}
            onOpenDelete={() => setIsDeleteDialogOpen(true)}
          />
        </div>
        <BookContentSection
          navigation={props.navigation}
          chapters={props.chapters}
          contentLabels={props.contentLabels}
          error={props.chapterError}
          isLoading={props.isChapterLoading}
          isManga={props.book.bookType === 'Manga'}
          onRetry={props.onRetryChapters}
          onSelectChapter={props.onSelectChapter}
        />
        {props.series && (
          <SeriesShelf
            actions={props.mangaVolumeActions}
            volumes={props.chapters}
            series={props.series}
            onSelectVolume={props.onSelectVolume}
            onSelectSeriesBook={props.onSelectSeriesBook}
          />
        )}
      </div>

      <BookDeleteDialog
        error={props.deleteError}
        isDeleting={props.isDeletingBook}
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={async (options) => props.onDeleteBook(options)}
      />
    </>
  );
}
