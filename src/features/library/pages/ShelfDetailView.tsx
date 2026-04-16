import {ArrowLeft, Bookmark, Heart} from 'lucide-react';
import {motion} from 'motion/react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {LibraryBook, Shelf} from '../models/types';

interface ShelfDetailViewProps {
  shelf: Shelf;
  books: LibraryBook[];
  onBack: () => void;
  onOpenBook: (book: LibraryBook) => void;
}

export function ShelfDetailView({
  shelf,
  books,
  onBack,
  onOpenBook,
}: ShelfDetailViewProps) {
  return (
    <motion.div
      animate={{opacity: 1, scale: 1, y: 0}}
      className="space-y-8"
      exit={{opacity: 0, scale: 0.98, y: -10}}
      initial={{opacity: 0, scale: 0.98, y: 10}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <div className="mb-10 flex items-center gap-4">
        <button
          className={`-ml-2 rounded-full p-2 transition-colors hover:bg-surface-muted hover:text-fg-primary ${themeClasses.textTertiary}`}
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div>
          <h2 className="text-2xl font-bold text-fg-primary">{shelf.name}</h2>
          <p className={`text-sm font-medium ${themeClasses.textSecondary}`}>
            {books.length} {messages.shelf.booksInCollection}
          </p>
        </div>
      </div>

      {books.length === 0 ? (
        <div className={`rounded-3xl p-10 text-center ${themeClasses.panel}`}>
          <h3 className="text-xl font-semibold text-fg-primary">{messages.shelf.emptyTitle}</h3>
          <p className={`mt-3 text-sm ${themeClasses.textSecondary}`}>{messages.shelf.emptyDescription}</p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
        {books.map((book, index) => (
          <motion.div
            key={book.id}
            animate={{opacity: 1, y: 0}}
            className="group flex flex-col gap-3"
            initial={{opacity: 0, y: 10}}
            transition={{duration: 0.3, delay: index * 0.05}}
          >
            <button
              className={`relative aspect-[2/3] cursor-pointer overflow-hidden rounded-lg ${themeClasses.panel}`}
              onClick={() => onOpenBook(book)}
              type="button"
            >
              <img
                alt={book.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                referrerPolicy="no-referrer"
                src={book.cover}
              />

              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 via-black/0 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <div className="flex translate-y-2 justify-end gap-2 transition-transform duration-300 group-hover:translate-y-0">
                  <span className="rounded-full bg-surface p-2 text-fg-primary shadow-sm transition-colors hover:text-accent">
                    <Bookmark className="h-3.5 w-3.5 fill-current" />
                  </span>
                  <span className="rounded-full bg-surface p-2 text-fg-primary shadow-sm transition-colors hover:text-accent">
                    <Heart className="h-3.5 w-3.5 fill-current" />
                  </span>
                </div>
              </div>
            </button>

            <div className="flex flex-col gap-1.5 px-1">
              <button
                className="line-clamp-1 cursor-pointer text-left text-sm font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent"
                onClick={() => onOpenBook(book)}
                type="button"
              >
                {book.title}
              </button>

              <div className="flex items-center justify-between">
                <div className="group/author flex items-center gap-1.5">
                  <img
                    alt={book.author}
                    className="h-4 w-4 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                    src={book.avatar}
                  />
                  <span
                    className={`max-w-[80px] truncate text-xs font-medium transition-colors group-hover/author:text-fg-primary ${themeClasses.textSecondary}`}
                  >
                    {book.author}
                  </span>
                </div>

                <div className={`flex shrink-0 items-center gap-1 text-[10px] font-medium ${themeClasses.textTertiary}`}>
                  <Heart className="h-3 w-3 fill-current" /> {book.likes}
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
