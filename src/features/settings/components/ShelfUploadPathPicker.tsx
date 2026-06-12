import {useState, type FormEvent, type ReactNode} from 'react';

import {Check, Folder, FolderPlus, LoaderCircle, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import type {ShelfCollectionSummary} from '@/features/library/models/types';
import {messages} from '@/i18n';

import {normalizeNewUploadCollectionName} from '../models/shelfUploadPath';

interface ShelfUploadPathPickerProps {
  collections: ShelfCollectionSummary[];
  isDisabled: boolean;
  isLoading: boolean;
  onSelectPath: (path: string) => void;
  rootPath: string;
  selectedPath: string;
}

interface UploadPathOptionProps {
  icon: ReactNode;
  isSelected: boolean;
  label: string;
  meta?: string;
  onSelect: () => void;
}

export function ShelfUploadPathPicker({
  collections,
  isDisabled,
  isLoading,
  onSelectPath,
  rootPath,
  selectedPath,
}: ShelfUploadPathPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionError, setNewCollectionError] = useState('');
  const displayedPath = selectedPath ? `${rootPath.replace(/\/$/, '')}/${selectedPath}` : rootPath;

  function selectPath(path: string) {
    onSelectPath(path);
    setIsOpen(false);
    setNewCollectionName('');
    setNewCollectionError('');
  }

  function submitNewCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedName = normalizeNewUploadCollectionName(newCollectionName);

    if (normalizedName.success === false) {
      setNewCollectionError(messages.settings.shelfUpload.invalidCollectionName);
      return;
    }

    selectPath(normalizedName.collectionName);
  }

  return (
    <div className="mt-1">
      <button
        className="group flex max-w-full items-center gap-2 rounded-lg py-1 pr-2 text-left text-sm text-fg-secondary transition-colors hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isDisabled}
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <span className="truncate" title={displayedPath}>{displayedPath}</span>
        {isLoading ? (
          <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" />
        ) : null}
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-overlay/30 p-4 backdrop-blur-sm"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className="flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
              exit={{opacity: 0, scale: 0.96, y: 12}}
              initial={{opacity: 0, scale: 0.96, y: 12}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
                <div className="min-w-0">
                  <h4 className="text-base font-bold text-fg-primary">
                    {messages.settings.shelfUpload.chooseUploadPath}
                  </h4>
                  <p className="mt-1 truncate text-sm text-fg-secondary" title={displayedPath}>{displayedPath}</p>
                </div>
                <button
                  className="shrink-0 rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={() => setIsOpen(false)}
                  title={messages.common.close}
                  type="button"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <UploadPathOption
                  icon={<Folder className="h-4 w-4" />}
                  isSelected={selectedPath === ''}
                  label={messages.settings.shelfUpload.uploadsRoot}
                  onSelect={() => selectPath('')}
                />

                {collections.length === 0 ? (
                  <div className="px-3 py-3 text-sm text-fg-tertiary">
                    {messages.settings.shelfUpload.noUploadCollections}
                  </div>
                ) : (
                  collections.map((collection) => (
                    <div key={collection.id}>
                      <UploadPathOption
                        icon={<Folder className="h-4 w-4" />}
                        isSelected={selectedPath === collection.name}
                        label={collection.name}
                        meta={`${collection.bookCount} ${messages.home.booksLabel}`}
                        onSelect={() => selectPath(collection.name)}
                      />
                    </div>
                  ))
                )}
              </div>

              <form className="border-t border-border-subtle p-4" onSubmit={submitNewCollection}>
                <label className="mb-2 block text-xs font-semibold text-fg-secondary" htmlFor="new-upload-collection">
                  {messages.settings.shelfUpload.newCollectionLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id="new-upload-collection"
                    className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-fg-primary outline-none transition-colors placeholder:text-fg-tertiary focus:border-fg-primary"
                    onChange={(event) => {
                      setNewCollectionName(event.target.value);
                      setNewCollectionError('');
                    }}
                    placeholder={messages.settings.shelfUpload.newCollectionPlaceholder}
                    value={newCollectionName}
                  />
                  <button
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-fg-primary text-surface transition-colors hover:bg-fg-secondary"
                    title={messages.common.add}
                    type="submit"
                  >
                    <FolderPlus className="h-4 w-4" />
                  </button>
                </div>
                {newCollectionError ? (
                  <div className="mt-2 text-xs text-danger">{newCollectionError}</div>
                ) : null}
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function UploadPathOption({
  icon,
  isSelected,
  label,
  meta,
  onSelect,
}: UploadPathOptionProps) {
  return (
    <button
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
        isSelected ? 'bg-accent-soft text-accent' : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
      }`}
      onClick={onSelect}
      type="button"
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium" title={label}>{label}</span>
        {meta ? <span className="block truncate text-xs text-fg-tertiary">{meta}</span> : null}
      </span>
      {isSelected ? <Check className="h-4 w-4 shrink-0" /> : null}
    </button>
  );
}
