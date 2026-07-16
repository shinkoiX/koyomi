import {useEffect, useRef, type KeyboardEvent} from 'react';

import {Search, X} from 'lucide-react';

import {BookSearchResults} from '@/components/shared/BookSearchResults';
import {useBookSearch} from '@/features/library/hooks/useBookSearch';
import {messages} from '@/i18n';

interface MobileBookSearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBook: (bookId: string) => void;
  onPrefetchBook: (bookId: string) => void;
}

export function MobileBookSearchOverlay({
  isOpen,
  onClose,
  onOpenBook,
  onPrefetchBook,
}: MobileBookSearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const search = useBookSearch({isEnabled: isOpen});
  const {reset} = search;

  useEffect(() => {
    if (!isOpen) {
      reset();
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => inputRef.current?.focus(), 0);

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, reset]);

  const openResult = (bookId: string) => {
    onOpenBook(bookId);
    onClose();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      onClose();
      return;
    }

    if (event.key === 'Enter' && search.results[0]) {
      event.preventDefault();
      openResult(search.results[0].id);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-surface md:hidden">
      <div className="border-b border-border-subtle px-4 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <div className="flex items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-fg-tertiary" />
            <input
              aria-label={messages.header.searchAriaLabel}
              autoComplete="off"
              className="h-12 w-full rounded-full border border-transparent bg-surface-muted pl-12 pr-4 text-base font-medium text-fg-primary outline-none transition-all focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent-soft"
              onChange={(event) => search.setQuery(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={messages.header.searchPlaceholder}
              ref={inputRef}
              type="text"
              value={search.query}
            />
          </div>

          <button
            aria-label={messages.common.close}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
            onClick={onClose}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div aria-label={messages.header.searchResults} className="min-h-0 flex-1 overflow-y-auto px-4 py-3" role="region">
        {search.canSearch ? (
          <BookSearchResults
            error={search.error}
            isLoading={search.isLoading}
            itemClassName="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-surface-muted focus:bg-surface-muted focus:outline-none"
            onOpenBook={openResult}
            onPrefetchBook={onPrefetchBook}
            results={search.results}
            variant="mobile"
          />
        ) : null}
      </div>
    </div>
  );
}
