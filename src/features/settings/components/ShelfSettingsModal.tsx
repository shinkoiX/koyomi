import {AnimatePresence, motion} from 'motion/react';
import {X} from 'lucide-react';

import type {Shelf} from '@/features/library/models/types';

import {SettingsToggleRow} from './SettingsPrimitives';

interface ShelfSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shelf: Shelf | null;
}

export function ShelfSettingsModal({isOpen, onClose, shelf}: ShelfSettingsModalProps) {
  return (
    <AnimatePresence>
      {isOpen && shelf ? (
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
              <h3 className="text-2xl font-bold text-fg-primary">{shelf.name}</h3>
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                onClick={onClose}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6">
              <ReadOnlyField label="Shelf Name" value={shelf.name} />
              <ReadOnlyField label="Book Type" value={shelf.bookType} />
              <ReadOnlyField label="Storage Path" value={shelf.storagePath} />

              <div className="rounded-2xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm text-fg-secondary">
                Editing existing shelf settings is not implemented yet. This modal now reflects real data from
                the database.
              </div>

              <div className="space-y-6 border-t border-border-subtle pt-4">
                <SettingsToggleRow
                  description="This will become active when metadata scraping is implemented."
                  enabled
                  title="Enable Scraping"
                />
                <SettingsToggleRow
                  description="This will become active when file write-back support exists."
                  title="Metadata Write-back"
                />
              </div>
            </div>

            <div className="mt-10 flex justify-end gap-3">
              <button
                className="rounded-full px-6 py-2.5 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted"
                onClick={onClose}
                type="button"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function ReadOnlyField({label, value}: {label: string; value: string}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <div className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm text-fg-primary">
        {value}
      </div>
    </div>
  );
}
