import {useEffect, useId, useState} from 'react';
import {createPortal} from 'react-dom';

import {Trash2} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface BookDeleteDialogProps {
  description?: string;
  error: string | null;
  isDeleting: boolean;
  isOpen: boolean;
  onClose: () => void;
  onDelete: (options: {deleteSourceFiles: boolean}) => Promise<void>;
  title?: string;
}

export function BookDeleteDialog({
  description = messages.book.deleteDialogDescription,
  error,
  isDeleting,
  isOpen,
  onClose,
  onDelete,
  title = messages.book.deleteDialogTitle,
}: BookDeleteDialogProps) {
  const titleId = useId();
  const [deleteSourceFiles, setDeleteSourceFiles] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDeleteSourceFiles(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || isDeleting) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isDeleting, isOpen, onClose]);

  async function confirmDelete() {
    try {
      await onDelete({deleteSourceFiles});
      onClose();
    } catch {
      // The caller owns the error message; keeping this mounted preserves the confirmation state.
    }
  }

  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          animate={{opacity: 1}}
          className={themeClasses.dialogBackdropStrong}
          exit={{opacity: 0}}
          initial={{opacity: 0}}
          role="presentation"
        >
          <motion.div
            animate={{scale: 1, y: 0}}
            aria-labelledby={titleId}
            aria-modal="true"
            className="w-full max-w-md rounded-3xl bg-surface p-7 shadow-2xl"
            exit={{scale: 0.98, y: 8}}
            initial={{scale: 0.98, y: 8}}
            role="dialog"
          >
            <div className="flex items-start gap-4">
              <span className="rounded-full bg-danger-soft p-3 text-danger">
                <Trash2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="text-lg font-semibold text-fg-primary">
                  {title}
                </h2>
                <p className={`mt-2 text-sm leading-6 ${themeClasses.textSecondary}`}>
                  {description}
                </p>
              </div>
            </div>

            <label className="mt-6 flex cursor-pointer items-center gap-3 px-1">
              <input
                checked={deleteSourceFiles}
                className="mt-1 h-4 w-4 accent-current"
                disabled={isDeleting}
                onChange={(event) => setDeleteSourceFiles(event.target.checked)}
                type="checkbox"
              />
              <span className="text-xs font-medium text-fg-secondary">
                {messages.book.deleteSourceFilesLabel}
              </span>
            </label>

            {error ? <p className={`mt-5 text-sm ${themeClasses.errorText}`}>{error}</p> : null}

            <div className="mt-7 flex justify-end gap-3">
              <button
                autoFocus
                className={themeClasses.dialogActionSecondary}
                disabled={isDeleting}
                onClick={onClose}
                type="button"
              >
                {messages.common.cancel}
              </button>
              <button
                aria-busy={isDeleting}
                className={themeClasses.dialogActionDanger}
                disabled={isDeleting}
                onClick={() => void confirmDelete()}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
                {isDeleting ? messages.book.deletingAction : messages.book.deleteConfirmAction}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
