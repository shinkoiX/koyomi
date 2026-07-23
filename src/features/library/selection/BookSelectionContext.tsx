import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type {LibraryBook} from '@/features/library/models/types';
import {
  selectBook as addBookToSelection,
  toggleBookSelection,
  updateSelectedBooks,
  type SelectedBooksById,
} from '@/features/library/models/bookSelection';

interface BookSelectionContextValue {
  clearSelection: () => void;
  isActive: boolean;
  isBookSelected: (bookId: string) => boolean;
  isCurrentPageSelected: boolean;
  registerBook: (book: LibraryBook) => () => void;
  selectBook: (book: LibraryBook) => void;
  selectedBooks: LibraryBook[];
  toggleBook: (book: LibraryBook) => void;
  toggleCurrentPage: () => void;
  updateBooks: (update: (book: LibraryBook) => LibraryBook) => void;
}

const BookSelectionContext = createContext<BookSelectionContextValue | null>(null);

export function BookSelectionProvider({
  children,
  scopeKey,
}: {
  children: ReactNode;
  scopeKey: string;
}) {
  const availableBooksRef = useRef<Map<string, Map<symbol, LibraryBook>>>(new Map());
  const [selectedBooksById, setSelectedBooksById] = useState<SelectedBooksById>(
    () => new Map(),
  );

  useEffect(() => {
    setSelectedBooksById(new Map());
  }, [scopeKey]);

  const clearSelection = useCallback(() => {
    setSelectedBooksById(new Map());
  }, []);

  const registerBook = useCallback((book: LibraryBook) => {
    const registrationId = Symbol(book.id);
    const registrations = availableBooksRef.current.get(book.id) ?? new Map();
    registrations.set(registrationId, book);
    availableBooksRef.current.set(book.id, registrations);

    return () => {
      const currentRegistrations = availableBooksRef.current.get(book.id);
      currentRegistrations?.delete(registrationId);

      if (currentRegistrations?.size === 0) {
        availableBooksRef.current.delete(book.id);
      }
    };
  }, []);

  const selectBook = useCallback((book: LibraryBook) => {
    setSelectedBooksById((current) => addBookToSelection(current, book));
  }, []);

  const toggleBook = useCallback((book: LibraryBook) => {
    setSelectedBooksById((current) => toggleBookSelection(current, book));
  }, []);

  const toggleCurrentPage = useCallback(() => {
    setSelectedBooksById((current) => {
      const availableBooks = getAvailableBooks(availableBooksRef.current);
      const isCurrentPageSelected = availableBooks.length > 0
        && availableBooks.every((book) => current.has(book.id));

      return isCurrentPageSelected
        ? new Map()
        : new Map(availableBooks.map((book) => [book.id, book]));
    });
  }, []);

  const updateBooks = useCallback((update: (book: LibraryBook) => LibraryBook) => {
    setSelectedBooksById((current) => updateSelectedBooks(current, update));
  }, []);

  const value = useMemo<BookSelectionContextValue>(() => ({
    clearSelection,
    isActive: selectedBooksById.size > 0,
    isBookSelected: (bookId) => selectedBooksById.has(bookId),
    isCurrentPageSelected: isEveryAvailableBookSelected(
      availableBooksRef.current,
      selectedBooksById,
    ),
    registerBook,
    selectBook,
    selectedBooks: [...selectedBooksById.values()],
    toggleBook,
    toggleCurrentPage,
    updateBooks,
  }), [
    clearSelection,
    registerBook,
    selectBook,
    selectedBooksById,
    toggleBook,
    toggleCurrentPage,
    updateBooks,
  ]);

  return (
    <BookSelectionContext.Provider value={value}>
      {children}
    </BookSelectionContext.Provider>
  );
}

export function useBookSelection() {
  const context = useContext(BookSelectionContext);

  if (!context) {
    throw new Error('useBookSelection must be used within BookSelectionProvider.');
  }

  return context;
}

function getAvailableBooks(
  availableBooks: Map<string, Map<symbol, LibraryBook>>,
) {
  return [...availableBooks.values()]
    .flatMap((registrations) => [...registrations.values()].slice(-1));
}

function isEveryAvailableBookSelected(
  availableBooks: Map<string, Map<symbol, LibraryBook>>,
  selectedBooks: SelectedBooksById,
) {
  const books = getAvailableBooks(availableBooks);

  return books.length > 0 && books.every((book) => selectedBooks.has(book.id));
}
