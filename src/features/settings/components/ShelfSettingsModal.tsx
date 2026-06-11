import {useEffect} from 'react';

import {AnimatePresence, motion} from 'motion/react';
import {Trash2, X} from 'lucide-react';

import type {SettingsShelfCard, ShelfBookType} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {shelfBookTypeOptions} from '@/features/settings/models/shelfManagement';

import {useDirectoryBrowser} from '../hooks/useDirectoryBrowser';

import {DirectoryBrowserDialog} from './DirectoryBrowserDialog';
import {BookTypeDropdown, InlineNotice, PathBrowseField, SettingsToggleRow} from './SettingsPrimitives';

interface ShelfSettingsModalProps {
  bookType: ShelfBookType;
  error: string | null;
  isDeleting: boolean;
  isOpen: boolean;
  isSubmitting: boolean;
  name: string;
  onBookTypeChange: (bookType: ShelfBookType) => void;
  onClose: () => void;
  onDelete: () => Promise<void> | void;
  onNameChange: (name: string) => void;
  onSubmit: () => Promise<void> | void;
  onUploadsPathChange: (uploadsPath: string) => void;
  onWatchedPathChange: (watchedPath: string) => void;
  shelf: SettingsShelfCard | null;
  uploadsPath: string;
  watchedPath: string;
}

export function ShelfSettingsModal({
  bookType,
  error,
  isDeleting,
  isOpen,
  isSubmitting,
  name,
  onBookTypeChange,
  onClose,
  onDelete,
  onNameChange,
  onSubmit,
  onUploadsPathChange,
  onWatchedPathChange,
  shelf,
  uploadsPath,
  watchedPath,
}: ShelfSettingsModalProps) {
  const {
    applyBrowsedPath,
    browseField,
    closeDirectoryBrowser,
    directoryBrowseError,
    directoryBrowseResult,
    isDirectoryBrowseLoading,
    openDirectoryBrowser,
    setBrowseRequestPath,
  } = useDirectoryBrowser({
    uploadsPath,
    watchedPath,
    onUploadsPathChange,
    onWatchedPathChange,
  });

  useEffect(() => {
    if (isOpen) {
      return;
    }

    closeDirectoryBrowser();
  }, [closeDirectoryBrowser, isOpen]);

  if (!isOpen || !shelf) {
    return null;
  }

  return (
    <>
      <AnimatePresence>
        <motion.div
          animate={{opacity: 1}}
          className={themeClasses.dialogBackdrop}
          exit={{opacity: 0}}
          initial={{opacity: 0}}
          onClick={onClose}
        >
          <motion.div
            animate={{opacity: 1, scale: 1, y: 0}}
            className={themeClasses.dialogPanel}
            exit={{opacity: 0, scale: 0.95, y: 20}}
            initial={{opacity: 0, scale: 0.95, y: 20}}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-center justify-between">
              <h3 className="text-2xl font-bold text-fg-primary">
                {name || shelf.name || messages.settings.shelfForm.saveTitleFallback}
              </h3>
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                onClick={onClose}
                title={messages.common.close}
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
                <label className="mb-2 block text-sm font-medium text-fg-secondary">
                  {messages.settings.shelfForm.name}
                </label>
                <input
                  className={themeClasses.formInput}
                  onChange={(event) => onNameChange(event.target.value)}
                  placeholder={messages.settings.shelfForm.namePlaceholder}
                  type="text"
                  value={name}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">
                  {messages.settings.shelfForm.bookType}
                </label>
                <BookTypeDropdown onChange={onBookTypeChange} options={shelfBookTypeOptions} value={bookType} />
              </div>

              <PathBrowseField
                label={messages.settings.shelfForm.watchedPath}
                onBrowse={() => openDirectoryBrowser('watchedPath')}
                onChange={onWatchedPathChange}
                placeholder={messages.settings.shelfForm.watchedPathPlaceholder}
                value={watchedPath}
              />

              <PathBrowseField
                label={messages.settings.shelfForm.uploadsPath}
                onBrowse={() => openDirectoryBrowser('uploadsPath')}
                onChange={onUploadsPathChange}
                placeholder={messages.settings.shelfForm.uploadsPathPlaceholder}
                value={uploadsPath}
              />

              {error ? <InlineNotice>{error}</InlineNotice> : null}

              <div className="space-y-6 border-t border-border-subtle pt-4">
                <SettingsToggleRow
                  description={messages.settings.shelfForm.scrapingEditDescription}
                  enabled
                  title={messages.settings.shelfForm.scraping}
                />
                <SettingsToggleRow
                  description={messages.settings.shelfForm.metadataWriteBackEditDescription}
                  title={messages.settings.shelfForm.metadataWriteBack}
                />
              </div>

              <div className="mt-10 flex items-center justify-between gap-3">
                <button
                  className={themeClasses.dialogActionDanger}
                  disabled={isSubmitting || isDeleting}
                  onClick={() => void onDelete()}
                  type="button"
                >
                  <Trash2 className="h-4 w-4" />
                  {isDeleting
                    ? messages.settings.shelfForm.deletingAction
                    : messages.settings.shelfForm.deleteAction}
                </button>

                <div className="flex gap-3">
                  <button
                    className={themeClasses.dialogActionSecondary}
                    onClick={onClose}
                    type="button"
                  >
                    {messages.common.cancel}
                  </button>
                  <button
                    className={themeClasses.dialogActionPrimary}
                    disabled={isSubmitting || isDeleting}
                    type="submit"
                  >
                    {isSubmitting
                      ? messages.settings.shelfForm.savingAction
                      : messages.settings.shelfForm.saveAction}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {browseField ? (
          <DirectoryBrowserDialog
            browseResult={directoryBrowseResult}
            error={directoryBrowseError}
            isLoading={isDirectoryBrowseLoading}
            onChooseCurrentDirectory={applyBrowsedPath}
            onClose={closeDirectoryBrowser}
            onNavigate={setBrowseRequestPath}
            title={
              browseField === 'watchedPath'
                ? messages.settings.shelfForm.watchedDirectoryTitle
                : messages.settings.shelfForm.uploadsDirectoryTitle
            }
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
