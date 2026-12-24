import {useEffect, useId, useRef} from 'react';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface Props {
  question: string;
  title: string;
  detail: string;
  label: string;
  percent?: number | null;
  pending?: boolean;
  error?: string;
  dismiss: () => void;
  confirm?: () => void | Promise<void>;
}

export function ReaderContinuationDialog({
  question, title, detail, label, percent, pending = false, error, dismiss, confirm,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-surface text-fg-primary shadow-2xl backdrop:bg-overlay/40 backdrop:backdrop-blur-sm"
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) dismiss();
      }}
      onClick={(event) => { if (event.target === event.currentTarget && !pending) dismiss(); }}
    >
      <div className="p-6">
        <h2 className="text-lg font-bold tracking-tight" id={heading}>{question}</h2>
        <p className="mt-4 line-clamp-2 break-words text-sm font-semibold">{title}</p>
        {(detail || percent != null) && (
          <div className="mt-1 flex items-center gap-3 text-sm text-fg-secondary">
            {detail && <p className="min-w-0 flex-1 truncate" title={detail}>{detail}</p>}
            {percent != null && (
              <span className="shrink-0 font-medium tabular-nums" title={messages.book.readingProgress}>
                {messages.reader.bookProgressPercent(percent)}
              </span>
            )}
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={pending} className={themeClasses.dialogActionSecondary} onClick={dismiss}>
            {messages.reader.stayHere}
          </button>
          {confirm && (
            <button type="button" aria-busy={pending} disabled={pending} className={themeClasses.dialogActionPrimary} onClick={() => void confirm()}>
              {pending ? messages.reader.loading : error ? messages.common.retry : label}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
