import {useEffect, useRef, useState, type Key} from 'react';

import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  RotateCcw,
  X,
} from 'lucide-react';
import {motion} from 'motion/react';

import {
  formatReaderTranslationTaskStatus,
  type ReaderTranslationTask,
} from '@/features/reader/models/readerTranslationTasks';
import {messages} from '@/i18n';

import {ReaderSelectionMarkdown} from './ReaderSelectionMarkdown';
import {ReaderTranslationModelSelect} from './ReaderTranslationModelSelect';
import {useReaderTranslationAutoFollow} from './useReaderTranslationAutoFollow';

interface ReaderTranslationDialogProps {
  activeTask: ReaderTranslationTask;
  key?: Key;
  modelOptions: string[];
  nowMs: number;
  onCancelTask: (taskId: string) => void;
  onClose: () => void;
  onModelChange: (taskId: string, model: string) => void;
  onRetryTask: (taskId: string) => void;
  selectedModel: string;
}

const statusLabels = {
  failedShort: messages.reader.selection.translationFailedShort,
  readyShort: messages.reader.selection.translationReadyShort,
  thinkingLoading: messages.reader.selection.translationThinkingLoading,
  translatingLoading: messages.reader.selection.translationLoading,
};

export function ReaderTranslationDialog({
  activeTask,
  modelOptions,
  nowMs,
  onCancelTask,
  onClose,
  onModelChange,
  onRetryTask,
  selectedModel,
}: ReaderTranslationDialogProps) {
  const [thinkingExpandedByRun, setThinkingExpandedByRun] = useState<Record<string, boolean>>({});
  const autoCollapsedRunsRef = useRef<Set<string>>(new Set());
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);
  const copyResetTimerRef = useRef<number | null>(null);
  const isStreaming = activeTask.status === 'streaming';
  const runKey = `${activeTask.id}:${activeTask.startedAt ?? 0}`;
  const isThinkingExpanded = thinkingExpandedByRun[runKey] ?? !activeTask.text;
  const statusText = formatReaderTranslationTaskStatus(activeTask, nowMs, statusLabels);
  const autoFollow = useReaderTranslationAutoFollow({
    isStreaming,
    text: `${activeTask.thinkingText}\n${activeTask.text}`,
  });

  useEffect(() => {
    if (activeTask.text && !autoCollapsedRunsRef.current.has(runKey)) {
      autoCollapsedRunsRef.current.add(runKey);
      setThinkingExpandedByRun((current) => ({...current, [runKey]: false}));
    }
  }, [activeTask.text, runKey]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => () => {
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
    }
  }, []);

  function handleCopy() {
    if (!activeTask.text) {
      return;
    }

    void navigator.clipboard?.writeText(activeTask.text);
    setCopiedTaskId(activeTask.id);

    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
    }

    copyResetTimerRef.current = window.setTimeout(() => {
      setCopiedTaskId(null);
      copyResetTimerRef.current = null;
    }, 1_500);
  }

  return (
    <motion.div
      animate={{opacity: 1}}
      className="fixed inset-0 z-[220] flex items-center justify-center bg-overlay/40 p-4 backdrop-blur-sm"
      data-reader-translation-dialog="true"
      data-reader-translation-ui="true"
      exit={{opacity: 0}}
      initial={{opacity: 0}}
      onClick={(event) => {
        event.stopPropagation();
        onClose();
      }}
      onContextMenu={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      transition={{duration: 0.16, ease: 'easeOut'}}
    >
      <motion.div
        animate={{opacity: 1, y: 0, scale: 1}}
        aria-labelledby="reader-translation-dialog-title"
        aria-modal="true"
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col rounded-2xl bg-surface shadow-2xl"
        exit={{opacity: 0, y: 8, scale: 0.98}}
        initial={{opacity: 0, y: 8, scale: 0.98}}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        transition={{duration: 0.18, ease: 'easeOut'}}
      >
        <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <h3
              id="reader-translation-dialog-title"
              className="truncate text-base font-semibold text-fg-primary"
            >
              {messages.reader.selection.translationTitle}
            </h3>
            {statusText ? (
              <p className="reader-translation-tabular mt-1 text-xs text-fg-tertiary">
                {statusText}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {activeTask.request !== null ? (
              <ReaderTranslationModelSelect
                modelOptions={modelOptions}
                onModelChange={(model) => onModelChange(activeTask.id, model)}
                selectedModel={selectedModel}
              />
            ) : null}

            {activeTask.status === 'error' && activeTask.request !== null ? (
              <button
                aria-label={messages.reader.selection.translationRetry}
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => onRetryTask(activeTask.id)}
                type="button"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            ) : null}

            <button
              aria-label={copiedTaskId === activeTask.id
                ? messages.reader.selection.translationCopied
                : messages.reader.selection.translationCopy}
              className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!activeTask.text}
              onClick={handleCopy}
              type="button"
            >
              {copiedTaskId === activeTask.id ? (
                <Check className="h-4 w-4 text-success" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>

            <button
              aria-label={messages.common.close}
              className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              data-reader-translation-close="true"
              onClick={onClose}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={autoFollow.containerRef}
            className={`reader-translation-scroll min-h-48 overflow-y-auto px-5 py-5 text-sm text-fg-primary ${
              isStreaming ? 'pb-16' : ''
            }`}
            onScroll={autoFollow.onScroll}
            onTouchMove={autoFollow.onTouchMove}
            onWheel={autoFollow.onWheel}
          >
            {activeTask.thinkingText ? (
              <div className={activeTask.text ? 'mb-4' : ''}>
                <button
                  aria-expanded={isThinkingExpanded}
                  className="flex items-center gap-1.5 rounded py-1 text-left text-xs font-medium text-fg-tertiary transition-colors hover:text-fg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  data-reader-translation-thinking-toggle="true"
                  onClick={() => {
                    setThinkingExpandedByRun((current) => ({
                      ...current,
                      [runKey]: !isThinkingExpanded,
                    }));
                  }}
                  type="button"
                >
                  {isThinkingExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{messages.reader.selection.translationThinking}</span>
                </button>
                {isThinkingExpanded ? (
                  <div
                    className="reader-translation-thinking-body"
                    data-reader-translation-thinking-body="true"
                  >
                    <ReaderSelectionMarkdown
                      isStreaming={isStreaming && !activeTask.text}
                      text={activeTask.thinkingText}
                      tone="muted"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {activeTask.text ? (
              <ReaderSelectionMarkdown isStreaming={isStreaming} text={activeTask.text} />
            ) : null}

            {isStreaming && !activeTask.text && !activeTask.thinkingText ? (
              <div aria-hidden="true" className="space-y-3 py-1">
                <div className="h-3 w-full animate-pulse rounded-full bg-surface-muted" />
                <div className="h-3 w-3/4 animate-pulse rounded-full bg-surface-muted" />
                <div className="h-3 w-1/2 animate-pulse rounded-full bg-surface-muted" />
              </div>
            ) : null}

            {activeTask.errorMessage ? (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-3 text-sm text-danger">
                <p className="min-w-0 flex-1">{activeTask.errorMessage}</p>
                {activeTask.request !== null ? (
                  <button
                    className="shrink-0 rounded-full border border-danger-border bg-surface px-3 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    onClick={() => onRetryTask(activeTask.id)}
                    type="button"
                  >
                    {messages.reader.selection.translationRetry}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {isStreaming ? (
            <div className="reader-translation-floating-cancel-anchor">
              <button
                className="reader-translation-floating-cancel pointer-events-auto inline-flex h-9 items-center gap-2 rounded-full border border-border-strong bg-surface/95 px-4 text-xs font-medium text-fg-secondary backdrop-blur-sm transition-colors hover:border-danger-border hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                data-reader-translation-cancel="true"
                onClick={() => onCancelTask(activeTask.id)}
                type="button"
              >
                <CancelSpinnerStopIcon />
                <span>{messages.reader.selection.translationCancel}</span>
              </button>
            </div>
          ) : null}
        </div>
      </motion.div>
    </motion.div>
  );
}

function CancelSpinnerStopIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill="none"
      viewBox="0 0 18 18"
    >
      <circle
        cx="9"
        cy="9"
        r="7.25"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeWidth="1.5"
      />
      <circle
        className="reader-translation-cancel-ring"
        cx="9"
        cy="9"
        r="7.25"
        stroke="currentColor"
        strokeDasharray="14 32"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
      <rect
        fill="currentColor"
        height="5"
        rx="1"
        width="5"
        x="6.5"
        y="6.5"
      />
    </svg>
  );
}
