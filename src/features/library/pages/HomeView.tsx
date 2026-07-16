import {motion} from 'motion/react';

import {HomeReadingSection} from '@/features/library/components/HomeReadingSection';
import {HomeRecentlyAddedSection} from '@/features/library/components/HomeRecentlyAddedSection';
import {HomeShelfSection} from '@/features/library/components/HomeShelfSection';
import {useHomeImageWarmup} from '@/features/library/hooks/useHomeImageWarmup';
import type {ReadingBook, RecentBook, ShelfCard} from '@/features/library/models/types';

interface HomeViewProps {
  currentlyReading: ReadingBook | null;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: RecentBook | ReadingBook) => void;
  onOpenCreateShelf: () => void;
  onOpenShelf: (shelfId: string) => void;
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
    <motion.div
      animate={{opacity: 1, y: 0}}
      className="space-y-20"
      exit={{opacity: 0, y: -15}}
      initial={{opacity: 0, y: 15}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <HomeShelfSection
        onOpenCreateShelf={props.onOpenCreateShelf}
        onOpenShelf={props.onOpenShelf}
        onViewAllShelves={props.onViewAllShelves}
        shelves={props.shelves}
      />
      <HomeReadingSection
        currentlyReading={props.currentlyReading}
        onContinueReading={props.onContinueReading}
        onOpenBook={props.onOpenBook}
        recentlyReading={props.recentlyReading}
      />
      <HomeRecentlyAddedSection books={props.recentlyAdded} onOpenBook={props.onOpenBook} />
    </motion.div>
  );
}
