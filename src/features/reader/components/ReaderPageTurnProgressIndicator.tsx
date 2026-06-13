import {messages} from '@/i18n';

interface ReaderPageTurnProgressIndicatorProps {
  currentPage: number;
  pageCount: number;
}

export function ReaderPageTurnProgressIndicator({
  currentPage,
  pageCount,
}: ReaderPageTurnProgressIndicatorProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-6">
      <div className="rounded-full border border-border-subtle bg-surface/95 px-4 py-2 text-xs font-semibold text-fg-secondary shadow-lg backdrop-blur-sm">
        {messages.reader.chapterPageProgress(currentPage, pageCount)}
      </div>
    </div>
  );
}
