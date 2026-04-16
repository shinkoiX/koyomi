import {useEffect, useState} from 'react';

import {AnimatePresence, motion} from 'motion/react';
import {ChevronLeft, FolderOpen, LoaderCircle, X} from 'lucide-react';

import type {DirectoryBrowseResult, ShelfBookType} from '@/features/library/models/types';
import {libraryGateway} from '@/services/library/libraryGateway';

import {BookTypeDropdown} from './SettingsPrimitives';

interface CreateShelfModalProps {
  bookType: ShelfBookType;
  error: string | null;
  isOpen: boolean;
  isSubmitting: boolean;
  name: string;
  onBookTypeChange: (bookType: ShelfBookType) => void;
  onClose: () => void;
  onNameChange: (name: string) => void;
  onUploadsPathChange: (uploadsPath: string) => void;
  onWatchedPathChange: (watchedPath: string) => void;
  onSubmit: () => Promise<void> | void;
  uploadsPath: string;
  watchedPath: string;
}

const shelfBookTypeOptions: ShelfBookType[] = ['Novel', 'Manga', 'Comic'];
const pathInputClassName =
  'w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent';

type BrowseField = 'watchedPath' | 'uploadsPath';

export function CreateShelfModal({
  bookType,
  error,
  isOpen,
  isSubmitting,
  name,
  onBookTypeChange,
  onClose,
  onNameChange,
  onUploadsPathChange,
  onWatchedPathChange,
  onSubmit,
  uploadsPath,
  watchedPath,
}: CreateShelfModalProps) {
  const [browseField, setBrowseField] = useState<BrowseField | null>(null);
  const [browseRequestPath, setBrowseRequestPath] = useState('');
  const [directoryBrowseResult, setDirectoryBrowseResult] = useState<DirectoryBrowseResult | null>(null);
  const [directoryBrowseError, setDirectoryBrowseError] = useState<string | null>(null);
  const [isDirectoryBrowseLoading, setIsDirectoryBrowseLoading] = useState(false);

  useEffect(() => {
    if (!browseField) {
      return;
    }

    let isCancelled = false;

    setDirectoryBrowseError(null);
    setIsDirectoryBrowseLoading(true);

    void libraryGateway
      .browseDirectories(browseRequestPath)
      .then((result) => {
        if (isCancelled) {
          return;
        }

        setDirectoryBrowseResult(result);
      })
      .catch((error: unknown) => {
        if (isCancelled) {
          return;
        }

        setDirectoryBrowseError(error instanceof Error ? error.message : 'Failed to browse directories.');
        setDirectoryBrowseResult(null);
      })
      .finally(() => {
        if (isCancelled) {
          return;
        }

        setIsDirectoryBrowseLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [browseField, browseRequestPath]);

  function openDirectoryBrowser(field: BrowseField) {
    setBrowseField(field);
    setBrowseRequestPath(field === 'watchedPath' ? watchedPath : uploadsPath);
    setDirectoryBrowseResult(null);
    setDirectoryBrowseError(null);
  }

  function closeDirectoryBrowser() {
    setBrowseField(null);
    setBrowseRequestPath('');
    setDirectoryBrowseResult(null);
    setDirectoryBrowseError(null);
  }

  function applyBrowsedPath() {
    if (!browseField || !directoryBrowseResult) {
      return;
    }

    if (browseField === 'watchedPath') {
      onWatchedPathChange(directoryBrowseResult.currentPath);
    } else {
      onUploadsPathChange(directoryBrowseResult.currentPath);
    }

    closeDirectoryBrowser();
  }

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
            className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl bg-surface p-8 shadow-2xl"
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
                  className={pathInputClassName}
                  onChange={(event) => onNameChange(event.target.value)}
                  placeholder="Enter a shelf name"
                  type="text"
                  value={name}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">Book Type</label>
                <BookTypeDropdown onChange={onBookTypeChange} options={shelfBookTypeOptions} value={bookType} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">Watched Path</label>
                <div className="flex gap-3">
                  <input
                    className={`${pathInputClassName} min-w-0 flex-1`}
                    onChange={(event) => onWatchedPathChange(event.target.value)}
                    placeholder="./library/watched"
                    type="text"
                    value={watchedPath}
                  />
                  <button
                    className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm font-medium text-fg-primary transition-colors hover:bg-surface"
                    onClick={() => openDirectoryBrowser('watchedPath')}
                    type="button"
                  >
                    Browse
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">Uploads Path</label>
                <div className="flex gap-3">
                  <input
                    className={`${pathInputClassName} min-w-0 flex-1`}
                    onChange={(event) => onUploadsPathChange(event.target.value)}
                    placeholder="./library/uploads"
                    type="text"
                    value={uploadsPath}
                  />
                  <button
                    className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm font-medium text-fg-primary transition-colors hover:bg-surface"
                    onClick={() => openDirectoryBrowser('uploadsPath')}
                    type="button"
                  >
                    Browse
                  </button>
                </div>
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

      {browseField ? (
        <DirectoryBrowserDialog
          browseResult={directoryBrowseResult}
          error={directoryBrowseError}
          isLoading={isDirectoryBrowseLoading}
          onChooseCurrentDirectory={applyBrowsedPath}
          onClose={closeDirectoryBrowser}
          onNavigate={(nextPath) => setBrowseRequestPath(nextPath)}
          title={browseField === 'watchedPath' ? 'Choose Watched Directory' : 'Choose Uploads Directory'}
        />
      ) : null}
    </AnimatePresence>
  );
}

function DirectoryBrowserDialog({
  browseResult,
  error,
  isLoading,
  onChooseCurrentDirectory,
  onClose,
  onNavigate,
  title,
}: {
  browseResult: DirectoryBrowseResult | null;
  error: string | null;
  isLoading: boolean;
  onChooseCurrentDirectory: () => void;
  onClose: () => void;
  onNavigate: (nextPath: string) => void;
  title: string;
}) {
  return (
    <motion.div
      animate={{opacity: 1}}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      exit={{opacity: 0}}
      initial={{opacity: 0}}
      onClick={onClose}
    >
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className="max-h-[calc(100vh-2rem)] w-full max-w-xl overflow-hidden rounded-3xl bg-surface shadow-2xl"
        exit={{opacity: 0, scale: 0.95, y: 20}}
        initial={{opacity: 0, scale: 0.95, y: 20}}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h3 className="text-xl font-bold text-fg-primary">{title}</h3>
            <p className="mt-1 text-sm text-fg-secondary">
              {browseResult ? browseResult.currentPath : '.'}
            </p>
          </div>
          <button
            className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
            onClick={onClose}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex max-h-[calc(100vh-10rem)] flex-col">
          <div className="flex items-center gap-3 border-b border-border-subtle p-4">
            <button
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-muted px-4 py-2 text-sm font-medium text-fg-primary transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!browseResult?.parentPath || isLoading}
              onClick={() => browseResult?.parentPath && onNavigate(browseResult.parentPath)}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
              Up
            </button>
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-fg-primary px-4 py-2 text-sm font-medium text-surface transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!browseResult || isLoading}
              onClick={onChooseCurrentDirectory}
              type="button"
            >
              <FolderOpen className="h-4 w-4" />
              Use This Folder
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center text-fg-secondary">
                <LoaderCircle className="h-6 w-6 animate-spin" />
              </div>
            ) : null}

            {!isLoading && error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            {!isLoading && !error && browseResult?.directories.length === 0 ? (
              <div className="rounded-2xl border border-border-subtle bg-surface-muted px-4 py-6 text-sm text-fg-secondary">
                No subdirectories in this location.
              </div>
            ) : null}

            {!isLoading && !error && browseResult?.directories.length ? (
              <div className="space-y-2">
                {browseResult.directories.map((directory) => (
                  <button
                    key={directory.relativePath}
                    className="flex w-full items-center gap-3 rounded-2xl border border-border-subtle bg-surface-muted px-4 py-3 text-left transition-colors hover:bg-surface"
                    onClick={() => onNavigate(directory.relativePath)}
                    type="button"
                  >
                    <FolderOpen className="h-4 w-4 text-fg-secondary" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-fg-primary">{directory.name}</div>
                      <div className="truncate text-xs text-fg-secondary">{directory.relativePath}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
