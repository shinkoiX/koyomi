import type {BrowserEpubDescriptor} from '../models/browserEpubTypes';

interface TemporaryEpubPreviewCardProps {
  book: BrowserEpubDescriptor;
  onOpen: () => void;
}

export function TemporaryEpubPreviewCard({
  book,
  onOpen,
}: TemporaryEpubPreviewCardProps) {
  return (
    <div
      className="reading-progress-card group flex w-full cursor-pointer flex-col items-start justify-between gap-6 rounded-2xl border border-border-subtle bg-surface p-6 text-left shadow-sm transition-shadow hover:shadow-md md:flex-row md:items-center md:gap-8 md:p-8"
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          onOpen();
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="flex w-full max-w-2xl items-center gap-5 md:gap-6">
        <div className="relative w-20 shrink-0 sm:w-24 md:w-28">
          <div className="cover-hover-content relative">
            {book.cover ? (
              <img
                alt={book.title}
                className="aspect-[2/3] w-full rounded-lg border border-border-subtle object-cover shadow-sm"
                src={book.cover}
              />
            ) : (
              <div className="flex aspect-[2/3] w-full items-center justify-center rounded-lg border border-border-subtle bg-surface-muted p-3 text-center text-xs font-semibold text-fg-secondary shadow-sm">
                {book.title}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div>
            <h3
              className="mb-1 line-clamp-3 break-words text-xl font-bold leading-tight text-fg-primary transition-colors group-hover:text-accent sm:text-2xl md:text-3xl"
              title={book.title}
            >
              {book.title}
            </h3>
            <p className="line-clamp-1 break-words text-sm font-medium text-fg-secondary">
              {book.author}
            </p>
          </div>
        </div>
      </div>

      <button
        className="w-full rounded-full bg-fg-primary px-8 py-3.5 text-center text-sm font-semibold text-surface shadow-sm transition-colors hover:bg-accent md:w-auto"
        onClick={(event) => {
          event.stopPropagation();
          onOpen();
        }}
        type="button"
      >
        Open
      </button>
    </div>
  );
}
