import {useState} from 'react';

import {ArrowLeft} from 'lucide-react';
import {motion} from 'motion/react';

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
  book: LibraryBook;
  chapters: BookChapter[];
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
  onSelectChapter: (chapterId: string) => void;
  onStartReading: () => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
}

export function BookDetailView(props: BookDetailViewProps) {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  return (
    <>
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className="space-y-12"
        exit={{opacity: 0, scale: 0.98, y: -15}}
        initial={{opacity: 0, scale: 0.98, y: 15}}
        transition={{duration: 0.3, ease: 'easeOut'}}
      >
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
          bookId={props.book.id}
          chapters={props.chapters}
          contentLabels={props.contentLabels}
          error={props.chapterError}
          isLoading={props.isChapterLoading}
          isManga={props.book.bookType === 'Manga'}
          mangaVolumeActions={props.mangaVolumeActions}
          onRetry={props.onRetryChapters}
          onSelectChapter={props.onSelectChapter}
        />
      </motion.div>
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
