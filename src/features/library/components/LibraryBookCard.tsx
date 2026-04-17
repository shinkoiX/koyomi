import {Bookmark, Heart} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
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
          cover={book.cover}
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
            {book.avatar ? (
              <img
                alt={book.author}
                className="h-4 w-4 rounded-full object-cover"
                referrerPolicy="no-referrer"
                src={book.avatar}
              />
            ) : null}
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
    </div>
  );
}
