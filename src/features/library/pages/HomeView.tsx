import {ChevronRight, Library} from 'lucide-react';
import {motion} from 'motion/react';

import {CoverImage} from '@/components/shared/CoverImage';
import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {
  ReadingBook,
  RecentBook,
  ShelfCard,
} from '../models/types';

interface HomeViewProps {
  shelves: ShelfCard[];
  currentlyReading: ReadingBook;
  recentlyAdded: RecentBook[];
  onOpenShelf: (shelfId: string) => void;
  onOpenCreateShelf: () => void;
  onOpenBook: (book: RecentBook | ReadingBook) => void;
  onContinueReading: (book: ReadingBook) => void;
}

export function HomeView({
  shelves,
  currentlyReading,
  recentlyAdded,
  onOpenShelf,
  onOpenCreateShelf,
  onOpenBook,
  onContinueReading,
}: HomeViewProps) {
  return (
    <motion.div
      animate={{opacity: 1, y: 0}}
      className="space-y-20"
      exit={{opacity: 0, y: -15}}
      initial={{opacity: 0, y: 15}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <section>
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-sm font-bold text-fg-primary">{messages.home.bookshelfCollections}</h2>
          <a className={`flex items-center gap-1 text-sm font-semibold ${themeClasses.accentLink}`} href="#">
            {messages.home.viewAll} <ChevronRight className="h-4 w-4" />
          </a>
        </div>

        {shelves.length > 0 ? (
          <div className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {shelves.map((shelf) => (
              <motion.button
                key={shelf.id}
                className="group flex w-32 shrink-0 snap-start flex-col gap-3 text-left md:w-40 lg:w-48"
                onClick={() => onOpenShelf(shelf.id)}
                transition={{duration: 0.2}}
                type="button"
                whileHover={{y: -4}}
              >
                <div className={`relative aspect-[2/3] overflow-hidden rounded-lg ${themeClasses.panel}`}>
                  <CoverImage
                    cover={shelf.cover}
                    imageClassName="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    title={shelf.name}
                  />
                  <div className="absolute inset-0 bg-black/10 transition-colors duration-300 group-hover:bg-black/0" />
                </div>

                <div className="flex flex-col px-1">
                  <h3 className="line-clamp-2 text-center text-sm font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent">
                    {shelf.name}
                  </h3>
                  <p className={`mt-1 text-center text-[11px] font-medium ${themeClasses.textTertiary}`}>
                    {shelf.count} {messages.home.booksLabel}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        ) : (
          <EmptyActionCard
            actionLabel={messages.home.createFirstShelf}
            icon={Library}
            onAction={onOpenCreateShelf}
            title={messages.home.emptyShelvesTitle}
          />
        )}
      </section>

      <section>
        <h2 className="mb-6 text-sm font-bold text-fg-primary">{messages.home.currentlyReading}</h2>

        <div
          className={`group flex w-full cursor-pointer flex-col items-start justify-between gap-6 rounded-2xl p-6 text-left transition-shadow hover:shadow-md md:flex-row md:items-center md:gap-8 md:p-8 ${themeClasses.panel}`}
          onClick={() => onOpenBook(currentlyReading)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              onOpenBook(currentlyReading);
            }
          }}
          role="button"
          tabIndex={0}
        >
          <div className="flex w-full max-w-2xl items-center gap-6">
            <CoverImage
              cover={selectBookListCover(currentlyReading)}
              imageClassName="aspect-[2/3] w-24 shrink-0 rounded-lg border border-border-subtle object-cover shadow-sm transition-transform duration-500 group-hover:scale-105 md:w-28"
              title={currentlyReading.title}
            />

            <div className="flex-1 space-y-4">
              <div>
                <h3 className="mb-1 text-2xl font-bold tracking-tight text-fg-primary transition-colors group-hover:text-accent md:text-3xl">
                  {currentlyReading.title}
                </h3>
                <p className={`text-sm font-medium ${themeClasses.textSecondary}`}>{currentlyReading.author}</p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className={`flex justify-between text-xs font-semibold ${themeClasses.textSecondary}`}>
                  <span>{currentlyReading.chapter}</span>
                  <span className="text-accent">{currentlyReading.progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{width: `${currentlyReading.progress}%`}}
                  />
                </div>
                <p className={`pt-1 text-[11px] font-medium ${themeClasses.textTertiary}`}>
                  {messages.home.lastRead} {currentlyReading.lastRead}
                </p>
              </div>
            </div>
          </div>

          <button
            className={`w-full rounded-full px-8 py-3.5 text-center text-sm font-semibold md:w-auto ${themeClasses.primaryButton}`}
            onClick={(event) => {
              event.stopPropagation();
              onContinueReading(currentlyReading);
            }}
            type="button"
          >
            {messages.home.continueReading}
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-6 text-sm font-bold text-fg-primary">{messages.home.recentlyAdded}</h2>
        <div className="flex flex-col">
          {recentlyAdded.map((book) => (
            <button
              key={book.id}
              className="group -mx-4 flex cursor-pointer items-center gap-4 rounded-xl border-b border-border-subtle px-4 py-4 text-left transition-colors hover:bg-surface-muted"
              onClick={() => onOpenBook(book)}
              type="button"
            >
              <CoverImage
                cover={selectBookListCover(book)}
                imageClassName="aspect-[2/3] w-12 rounded border border-border-subtle object-cover shadow-sm"
                title={book.title}
              />
              <div className="flex-1">
                <h4 className="font-semibold text-fg-primary transition-colors group-hover:text-accent">
                  {book.title}
                </h4>
                <p className={`text-sm font-medium ${themeClasses.textSecondary}`}>{book.author}</p>
              </div>
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${themeClasses.panelMuted} ${themeClasses.textTertiary}`}
              >
                {book.added}
              </span>
            </button>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
