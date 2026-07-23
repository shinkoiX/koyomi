import {HomeReadingSection} from '@/features/library/components/HomeReadingSection';
import {HomeRecentlyAddedSection} from '@/features/library/components/HomeRecentlyAddedSection';
import {HomeShelfSection} from '@/features/library/components/HomeShelfSection';
import {useHomeImageWarmup} from '@/features/library/hooks/useHomeImageWarmup';
import type {
  BookCardActions,
  ReadingBook,
  RecentBook,
  ShelfCard,
} from '@/features/library/models/types';

interface HomeViewProps {
  bookActions: BookCardActions;
  currentlyReading: ReadingBook | null;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: RecentBook | ReadingBook) => void;
  onOpenCreateShelf: () => void;
  onOpenShelf: (shelfId: string) => void;
  onPrefetchBook: (book: RecentBook | ReadingBook) => void;
  onPrefetchShelf: (shelfId: string) => void;
  onViewAllShelves: () => void;
  recentlyAdded: RecentBook[];
  recentlyReading: ReadingBook[];
  shelves: ShelfCard[];
}

export function HomeView(props: HomeViewProps) {
  useHomeImageWarmup({
    currentlyReading: props.currentlyReading,
    recentlyAdded: props.recentlyAdded,
    recentlyReading: props.recentlyReading,
    shelves: props.shelves,
  });

  return (
    <div className="space-y-20">
      <HomeShelfSection
        onOpenCreateShelf={props.onOpenCreateShelf}
        onOpenShelf={props.onOpenShelf}
        onPrefetchShelf={props.onPrefetchShelf}
        onViewAllShelves={props.onViewAllShelves}
        shelves={props.shelves}
      />
      <HomeReadingSection
        bookActions={props.bookActions}
        currentlyReading={props.currentlyReading}
        onContinueReading={props.onContinueReading}
        onOpenBook={props.onOpenBook}
        onPrefetchBook={props.onPrefetchBook}
        recentlyReading={props.recentlyReading}
      />
      <HomeRecentlyAddedSection
        books={props.recentlyAdded}
        onOpenBook={props.onOpenBook}
        onPrefetchBook={props.onPrefetchBook}
      />
    </div>
  );
}
