import {useRef, useState, type UIEvent} from 'react';

import type {LibraryView, SelectableBook, ShelfCollection} from '../models/types';

export function useLibraryViewModel() {
  const [activeShelf, setActiveShelf] = useState<ShelfCollection | null>(null);
  const [activeBook, setActiveBook] = useState<SelectableBook | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [showReaderUI, setShowReaderUI] = useState(true);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const readerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);

  const activeView: LibraryView = activeBook ? 'book' : activeShelf ? 'shelf' : 'home';

  const goHome = () => {
    setActiveBook(null);
    setActiveShelf(null);
    setIsReading(false);
    setIsTocOpen(false);
    setIsSettingsOpen(false);
    setShowReaderUI(true);
  };

  const openShelf = (shelf: ShelfCollection) => {
    setActiveShelf(shelf);
    setActiveBook(null);
    setIsReading(false);
  };

  const closeShelf = () => {
    setActiveShelf(null);
  };

  const openBook = (book: SelectableBook) => {
    setActiveBook(book);
  };

  const closeBook = () => {
    setActiveBook(null);
    setIsReading(false);
  };

  const startReading = (book?: SelectableBook) => {
    if (book) {
      setActiveBook(book);
    }
    setIsReading(true);
  };

  const closeReader = () => {
    setIsReading(false);
    setIsTocOpen(false);
    setIsSettingsOpen(false);
    setShowReaderUI(true);
  };

  const handleReaderScroll = (event: UIEvent<HTMLDivElement>) => {
    const currentScrollY = event.currentTarget.scrollTop;

    if (currentScrollY > scrollRef.current + 20) {
      setShowReaderUI(false);
      scrollRef.current = currentScrollY;
      return;
    }

    if (currentScrollY < scrollRef.current - 20) {
      setShowReaderUI(true);
      scrollRef.current = currentScrollY;
    }
  };

  const scrollReaderToTop = () => {
    readerRef.current?.scrollTo({top: 0, behavior: 'smooth'});
  };

  return {
    state: {
      activeShelf,
      activeBook,
      activeView,
      isReading,
      showReaderUI,
      isTocOpen,
      isSettingsOpen,
    },
    refs: {
      readerRef,
    },
    actions: {
      goHome,
      openShelf,
      closeShelf,
      openBook,
      closeBook,
      startReading,
      closeReader,
      handleReaderScroll,
      toggleReaderUI: () => setShowReaderUI((current) => !current),
      openToc: () => setIsTocOpen(true),
      closeToc: () => setIsTocOpen(false),
      openSettings: () => setIsSettingsOpen(true),
      closeSettings: () => setIsSettingsOpen(false),
      scrollReaderToTop,
    },
  };
}
