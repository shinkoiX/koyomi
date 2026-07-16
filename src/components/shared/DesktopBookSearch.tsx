import {useEffect, useRef, useState, type KeyboardEvent} from 'react';

import {Search, X} from 'lucide-react';

import {BookSearchResults} from '@/components/shared/BookSearchResults';
import {useBookSearch} from '@/features/library/hooks/useBookSearch';
import {messages} from '@/i18n';

interface DesktopBookSearchProps {
  isAvailable: boolean;
  onOpenBook: (bookId: string) => void;
  onPrefetchBook: (bookId: string) => void;
}

export function DesktopBookSearch({
  isAvailable,
  onOpenBook,
  onPrefetchBook,
}: DesktopBookSearchProps) {
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const search = useBookSearch({isEnabled: isAvailable});
  const shouldShowPopover = isFocused && search.canSearch && isAvailable;

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsFocused(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  const closeSearch = () => {
    setIsFocused(false);
    search.reset();
  };
  const openResult = (bookId: string) => {
    onOpenBook(bookId);
    closeSearch();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      closeSearch();
      return;
    }

    if (event.key === 'Enter' && search.results[0]) {
      event.preventDefault();
      openResult(search.results[0].id);
    }
  };

  return (
    <div className="relative hidden w-64 md:block" ref={containerRef}>
      <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-tertiary" />
      <input
        aria-label={messages.header.searchAriaLabel}
        autoComplete="off"
        className="w-full rounded-full border border-transparent bg-surface-muted py-2.5 pl-11 pr-10 text-sm font-medium transition-all hover:border-accent-soft hover:bg-surface focus:border-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
        disabled={!isAvailable}
        onChange={(event) => search.setQuery(event.target.value)}
        onFocus={() => setIsFocused(true)}
        onKeyDown={handleKeyDown}
        placeholder={messages.header.searchPlaceholder}
        type="text"
        value={search.query}
      />
      {search.query ? (
        <button
          aria-label={messages.common.close}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-fg-tertiary transition-colors hover:bg-surface hover:text-fg-primary"
          onClick={closeSearch}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}

      {shouldShowPopover ? (
        <div
          aria-label={messages.header.searchResults}
          className="absolute right-0 top-[calc(100%+0.75rem)] z-[70] w-96 overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-2xl shadow-fg-primary/10"
          role="region"
        >
          <BookSearchResults
            error={search.error}
            isLoading={search.isLoading}
            itemClassName="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-muted focus:bg-surface-muted focus:outline-none"
            onOpenBook={openResult}
            onPrefetchBook={onPrefetchBook}
            results={search.results}
            variant="desktop"
          />
        </div>
      ) : null}
    </div>
  );
}
