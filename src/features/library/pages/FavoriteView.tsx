import {Heart} from 'lucide-react';
import {motion} from 'motion/react';

import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {HorizontalScroller} from '@/components/shared/HorizontalScroller';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {LibraryBook, Shelf} from '../models/types';

interface FavoriteShelfSection {
  books: LibraryBook[];
  shelf: Shelf;
}

interface FavoriteViewProps {
  sections: FavoriteShelfSection[];
  onOpenBook: (bookId: string) => void;
  onOpenLibrary: () => void;
}

export function FavoriteView({sections, onOpenBook, onOpenLibrary}: FavoriteViewProps) {
  const hasContent = sections.some((section) => section.books.length > 0);

  return (
    <motion.div
      animate={{opacity: 1, y: 0}}
      className="space-y-12"
      exit={{opacity: 0, y: -12}}
      initial={{opacity: 0, y: 12}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-fg-primary">{messages.header.nav.favorite}</h1>
      </div>

      {hasContent ? (
        <div className="space-y-14">
          {sections.map((section) => (
            <section key={section.shelf.id}>
              <div className="mb-6 flex items-end justify-between gap-4">
                <h2 className="text-sm font-bold text-fg-primary">{section.shelf.name}</h2>
                <span className={`text-xs font-semibold ${themeClasses.textTertiary}`}>
                  {section.books.length} {messages.home.booksLabel}
                </span>
              </div>

              <HorizontalScroller
                ariaLabelPrefix={`${section.shelf.name} favorite books`}
                itemSelector="[data-favorite-book-card='true']"
              >
                {section.books.map((book, index) => (
                  <motion.div
                    data-favorite-book-card="true"
                    key={book.id}
                    animate={{opacity: 1, y: 0}}
                    className="w-32 shrink-0 snap-start md:w-40 lg:w-48"
                    initial={{opacity: 0, y: 10}}
                    transition={{duration: 0.25, delay: Math.min(index, 12) * 0.03}}
                  >
                    <LibraryBookCard
                      book={book}
                      index={index}
                      onOpenBook={(nextBook) => onOpenBook(nextBook.id)}
                    />
                  </motion.div>
                ))}
              </HorizontalScroller>
            </section>
          ))}
        </div>
      ) : (
        <EmptyActionCard
          actionLabel={messages.header.nav.library}
          icon={Heart}
          onAction={onOpenLibrary}
          title={messages.favorite.emptyTitle}
        />
      )}
    </motion.div>
  );
}
