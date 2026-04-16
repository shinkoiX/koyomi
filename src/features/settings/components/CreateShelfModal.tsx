import {AnimatePresence, motion} from 'motion/react';
import {X} from 'lucide-react';

import type {ShelfBookType} from '@/features/library/models/types';

interface CreateShelfModalProps {
  bookType: ShelfBookType;
  error: string | null;
  isOpen: boolean;
  isSubmitting: boolean;
  name: string;
  onBookTypeChange: (bookType: ShelfBookType) => void;
  onClose: () => void;
  onNameChange: (name: string) => void;
  onStoragePathChange: (storagePath: string) => void;
  onSubmit: () => Promise<void> | void;
  storagePath: string;
}

const shelfBookTypeOptions: ShelfBookType[] = ['Novel', 'Manga', 'Comic'];

export function CreateShelfModal({
  bookType,
  error,
  isOpen,
  isSubmitting,
  name,
  onBookTypeChange,
  onClose,
  onNameChange,
  onStoragePathChange,
  onSubmit,
  storagePath,
}: CreateShelfModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          animate={{opacity: 1}}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          exit={{opacity: 0}}
          initial={{opacity: 0}}
          onClick={onClose}
        >
          <motion.div
            animate={{opacity: 1, scale: 1, y: 0}}
            className="w-full max-w-md overflow-hidden rounded-3xl bg-surface p-8 shadow-2xl"
            exit={{opacity: 0, scale: 0.95, y: 20}}
            initial={{opacity: 0, scale: 0.95, y: 20}}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-center justify-between">
              <h3 className="text-2xl font-bold text-fg-primary">Create New Shelf</h3>
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                onClick={onClose}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              className="space-y-6"
              onSubmit={(event) => {
                event.preventDefault();
                void onSubmit();
              }}
            >
              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">Shelf Name</label>
                <input
                  className="w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                  onChange={(event) => onNameChange(event.target.value)}
                  placeholder="Enter a shelf name"
                  type="text"
                  value={name}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">Book Type</label>
                <select
                  className="w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm text-fg-secondary outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                  onChange={(event) => onBookTypeChange(event.target.value as ShelfBookType)}
                  value={bookType}
                >
                  {shelfBookTypeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">Storage Path</label>
                <input
                  className="w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                  onChange={(event) => onStoragePathChange(event.target.value)}
                  type="text"
                  value={storagePath}
                />
              </div>

              {error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="space-y-6 border-t border-border-subtle pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-fg-primary">Enable Scraping</p>
                    <p className="mt-1 text-sm text-fg-secondary">
                      Metadata fetching is planned but not enabled in this step.
                    </p>
                  </div>
                  <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-fg-secondary">
                    Later
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-fg-primary">Metadata Write-back</p>
                    <p className="mt-1 text-sm text-fg-secondary">
                      File write-back is also deferred until scanning exists.
                    </p>
                  </div>
                  <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-fg-secondary">
                    Later
                  </span>
                </div>
              </div>

              <div className="mt-10 flex justify-end gap-3">
                <button
                  className="rounded-full px-6 py-2.5 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted"
                  onClick={onClose}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-full bg-fg-primary px-6 py-2.5 text-sm font-medium text-surface shadow-md transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? 'Creating...' : 'Create Shelf'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
