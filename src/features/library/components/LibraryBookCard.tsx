import {Bookmark, Heart} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {themeClasses} from '@/theme/tokens';

import type {LibraryBook} from '../models/types';

interface LibraryBookCardProps {
  book: LibraryBook;
  index?: number;
  onOpenBook: (book: LibraryBook) => void;
}

export function LibraryBookCard({book, index = 0, onOpenBook}: LibraryBookCardProps) {
  return (
    <div className="group flex flex-col gap-3" data-index={index}>
      <button
        className={`relative aspect-[2/3] cursor-pointer overflow-hidden rounded-lg ${themeClasses.panel}`}
        onClick={() => onOpenBook(book)}
        type="button"
      >
        <CoverImage
          cover={selectBookListCover(book)}
          imageClassName="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          title={book.title}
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

      <div className="px-1">
        <button
          className="line-clamp-1 cursor-pointer text-left text-sm font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent"
          onClick={() => onOpenBook(book)}
          title={book.title}
          type="button"
        >
          {book.title}
        </button>
      </div>
    </div>
  );
}
