import {useEffect, useRef, useState} from 'react';

import {Bot, ChevronDown, ChevronRight, Copy, X} from 'lucide-react';

import {messages} from '@/i18n';

import {ReaderSelectionMarkdown} from './ReaderSelectionMarkdown';
import {useReaderTranslationAutoFollow} from './useReaderTranslationAutoFollow';

export interface ReaderTranslationDialogState {
  errorMessage: string | null;
  isOpen: boolean;
  isStreaming: boolean;
  status: string;
  text: string;
  thinkingText: string;
}

export const closedReaderTranslationDialogState: ReaderTranslationDialogState = {
  errorMessage: null,
  isOpen: false,
  isStreaming: false,
  status: '',
  text: '',
  thinkingText: '',
};

export function ReaderTranslationDialog({
  errorMessage,
  isStreaming,
  modelOptions,
  onClose,
  onModelChange,
  selectedModel,
  status,
  text,
  thinkingText,
}: Omit<ReaderTranslationDialogState, 'isOpen'> & {
  modelOptions: string[];
  onClose: () => void;
  onModelChange: (model: string) => void;
  selectedModel: string;
}) {
  const [isThinkingExpanded, setIsThinkingExpanded] = useState(true);
  const autoCollapsedRef = useRef(false);
  const autoFollow = useReaderTranslationAutoFollow({
    isStreaming,
    text: `${thinkingText}\n${text}`,
  });

  useEffect(() => {
    if (!text && !thinkingText) {
      autoCollapsedRef.current = false;
      setIsThinkingExpanded(true);
      return;
    }

    if (text && !autoCollapsedRef.current) {
      autoCollapsedRef.current = true;
      setIsThinkingExpanded(false);
    }
  }, [text, thinkingText]);

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center bg-overlay/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col rounded-2xl bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-fg-primary">
              {messages.reader.selection.translationTitle}
            </h3>
            <p className="mt-1 text-xs text-fg-tertiary">
              {status}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {modelOptions.length > 0 ? (
              <label
                className="relative rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
              >
                <Bot className="h-4 w-4" />
                <select
                  className="absolute inset-0 h-full w-full opacity-0"
                  defaultValue={selectedModel}
                  onChange={(event) => onModelChange(event.target.value)}
                >
                  {modelOptions.map((model) => (
                    <option key={model}>{model}</option>
                  ))}
                </select>
              </label>
            ) : null}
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
        <div
          ref={autoFollow.containerRef}
          className="min-h-48 overflow-y-auto px-5 py-5 text-sm text-fg-primary"
          onScroll={autoFollow.onScroll}
          onTouchMove={autoFollow.onTouchMove}
          onWheel={autoFollow.onWheel}
        >
          {thinkingText ? (
            <div className={`${text ? 'mb-4' : ''} rounded-xl border border-border-subtle bg-surface-muted/70`}>
              <button
                aria-expanded={isThinkingExpanded}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-fg-secondary transition-colors hover:text-fg-primary"
                onClick={() => setIsThinkingExpanded((expanded) => !expanded)}
                type="button"
              >
                {isThinkingExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" />
                )}
                <span>{messages.reader.selection.translationThinking}</span>
              </button>
              {isThinkingExpanded ? (
                <div className="border-t border-border-subtle px-3.5 py-3 text-xs text-fg-secondary">
                  <ReaderSelectionMarkdown isStreaming={isStreaming && !text} text={thinkingText} />
                </div>
              ) : null}
            </div>
          ) : null}
          {text ? <ReaderSelectionMarkdown isStreaming={isStreaming} text={text} /> : null}
          {errorMessage ? <p className="mt-4 text-sm text-danger">{errorMessage}</p> : null}
        </div>
      </div>
    </div>
  );
}
