import {RotateCcw} from 'lucide-react';

import {messages} from '@/i18n';

interface MangaReaderZoomControlProps {
  isRaised: boolean;
  onReaderActivity: () => void;
  onResetZoom: () => void;
  zoomPercentLabel: string;
}

export function MangaReaderZoomControl({
  isRaised,
  onReaderActivity,
  onResetZoom,
  zoomPercentLabel,
}: MangaReaderZoomControlProps) {
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-6 ${
      isRaised ? 'bottom-24' : 'bottom-6'
    }`}>
      <div
        className="pointer-events-auto flex items-center gap-2 rounded-full border border-border-subtle bg-surface/95 px-3 py-2 text-xs font-semibold text-fg-secondary shadow-lg backdrop-blur-sm"
        onClick={(event) => {
          onReaderActivity();
          event.stopPropagation();
        }}
        onPointerCancel={(event) => {
          event.stopPropagation();
        }}
        onPointerDown={(event) => {
          onReaderActivity();
          event.stopPropagation();
        }}
        onPointerMove={(event) => {
          onReaderActivity();
          event.stopPropagation();
        }}
        onPointerUp={(event) => {
          onReaderActivity();
          event.stopPropagation();
        }}
      >
        <span className="min-w-12 text-center tabular-nums">{zoomPercentLabel}</span>
        <button
          aria-label={messages.reader.resetZoom}
          className="rounded-full p-1.5 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
          onClick={(event) => {
            onReaderActivity();
            event.stopPropagation();
            onResetZoom();
          }}
          title={messages.reader.resetZoom}
          type="button"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
