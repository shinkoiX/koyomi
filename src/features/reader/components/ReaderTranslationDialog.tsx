import {Copy, X} from 'lucide-react';

import {messages} from '@/i18n';

import {ReaderSelectionMarkdown} from './ReaderSelectionMarkdown';

export interface ReaderTranslationDialogState {
  cacheHit: boolean;
  errorMessage: string | null;
  isOpen: boolean;
  isStreaming: boolean;
  text: string;
}

export const closedReaderTranslationDialogState: ReaderTranslationDialogState = {
  cacheHit: false,
  errorMessage: null,
  isOpen: false,
  isStreaming: false,
  text: '',
};

export function ReaderTranslationDialog({
  cacheHit,
  errorMessage,
  isStreaming,
  onClose,
  text,
}: Omit<ReaderTranslationDialogState, 'isOpen'> & {
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center bg-overlay/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col rounded-2xl bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-fg-primary">
              {messages.reader.selection.translationTitle}
            </h3>
            <p className="mt-1 text-xs text-fg-tertiary">
              {cacheHit
                ? messages.reader.selection.translationCached
                : isStreaming
                  ? messages.reader.selection.translationLoading
                  : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!text}
              onClick={() => {
                void navigator.clipboard?.writeText(text);
              }}
              title={messages.reader.selection.translationCopy}
              type="button"
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
              onClick={onClose}
              title={messages.common.close}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="min-h-48 overflow-y-auto px-5 py-5 text-sm text-fg-primary">
          {text
            ? <ReaderSelectionMarkdown isStreaming={isStreaming} text={text} />
            : isStreaming
              ? messages.reader.selection.translationLoading
              : ''}
          {errorMessage ? <p className="mt-4 text-sm text-danger">{errorMessage}</p> : null}
        </div>
      </div>
    </div>
  );
}
