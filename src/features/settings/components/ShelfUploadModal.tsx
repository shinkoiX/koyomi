import {AnimatePresence, motion} from 'motion/react';
import {FileUp, FolderUp, X} from 'lucide-react';

import type {Shelf} from '@/features/library/models/types';

import {UploadChoicePanel} from './SettingsPrimitives';

interface ShelfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  shelf: Shelf | null;
}

export function ShelfUploadModal({isOpen, onClose, shelf}: ShelfUploadModalProps) {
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
            className="w-full max-w-3xl overflow-hidden rounded-3xl bg-surface shadow-2xl"
            exit={{opacity: 0, scale: 0.95, y: 20}}
            initial={{opacity: 0, scale: 0.95, y: 20}}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-subtle p-6">
              <h3 className="text-xl font-bold text-fg-primary">Upload to {shelf.name}</h3>
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                onClick={onClose}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex h-[400px] flex-col md:flex-row">
              <UploadChoicePanel
                description="Drag and drop files here or click to browse local files."
                icon={FileUp}
                title="Upload Books"
                withBorder
              />
              <UploadChoicePanel
                description="Drag and drop folders here or click to browse local directories."
                icon={FolderUp}
                title="Upload Collection"
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
