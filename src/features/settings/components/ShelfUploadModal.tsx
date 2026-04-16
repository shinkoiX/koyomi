import {AnimatePresence, motion} from 'motion/react';
import {FileUp, FolderUp, LoaderCircle, X} from 'lucide-react';

import type {Shelf} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {useShelfUploadViewModel} from '../hooks/useShelfUploadViewModel';
import {formatUploadFileSize} from '../models/shelfUpload';

import {InlineNotice} from './SettingsPrimitives';
import {ShelfUploadDropZone} from './ShelfUploadDropZone';

interface ShelfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  shelf: Shelf | null;
}

export function ShelfUploadModal({isOpen, onClose, shelf}: ShelfUploadModalProps) {
  const {
    collectionInputRef,
    dragTarget,
    error,
    fileInputRef,
    handleCollectionDrop,
    handleCollectionInputChange,
    handleFileDrop,
    handleFileInputChange,
    isUploading,
    setDragTarget,
    summary,
    uploadTarget,
    uploadBatch,
  } = useShelfUploadViewModel({
    isOpen,
    shelfId: shelf?.id ?? null,
  });

  const isFileUploadActive = isUploading && uploadTarget === 'files';
  const isCollectionUploadActive = isUploading && uploadTarget === 'collection';

  if (!isOpen || !shelf) {
    return null;
  }

  return (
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
          className="w-full max-w-3xl overflow-hidden rounded-3xl bg-surface shadow-2xl"
          exit={{opacity: 0, scale: 0.95, y: 20}}
          initial={{opacity: 0, scale: 0.95, y: 20}}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-border-subtle p-6">
            <div>
              <h3 className="text-xl font-bold text-fg-primary">
                {messages.settings.shelfUpload.titlePrefix} {shelf.name}
              </h3>
              <p className="mt-1 text-sm text-fg-secondary">{shelf.uploadsPath}</p>
            </div>
            <button
              className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
              onClick={onClose}
              title={messages.common.close}
              type="button"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex h-[400px] flex-col md:flex-row">
            <input
              ref={fileInputRef}
              className="hidden"
              onChange={handleFileInputChange}
              type="file"
              multiple
            />

            <input
              ref={collectionInputRef}
              className="hidden"
              directory=""
              onChange={handleCollectionInputChange}
              type="file"
              webkitdirectory=""
              multiple
            />

            <ShelfUploadDropZone
              isActive={dragTarget === 'files'}
              isDisabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault();
                setDragTarget('files');
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  return;
                }

                setDragTarget(null);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (dragTarget !== 'files') {
                  setDragTarget('files');
                }
              }}
              onDrop={handleFileDrop}
              panelClassName="flex-1 border-b border-border-subtle bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted md:border-b-0 md:border-r"
            >
              <div className="group relative flex h-full cursor-pointer flex-col items-center justify-center overflow-hidden">
                <div className="pointer-events-none relative z-10 flex flex-col items-center">
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface group-data-[active=true]:scale-110 group-data-[active=true]:border-fg-primary group-data-[active=true]:bg-fg-primary group-data-[active=true]:text-surface">
                    {isFileUploadActive ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <FileUp className="h-7 w-7" />}
                  </div>
                  <h4 className="mb-2 text-lg font-bold text-fg-primary">
                    {messages.settings.shelfUpload.uploadBooksTitle}
                  </h4>
                  <p className="max-w-[200px] text-center text-sm text-fg-secondary">
                    {isFileUploadActive
                      ? messages.settings.shelfUpload.uploadingDescription
                      : messages.settings.shelfUpload.uploadBooksDescription}
                  </p>
                </div>
              </div>
            </ShelfUploadDropZone>

            <ShelfUploadDropZone
              isActive={dragTarget === 'collection'}
              isDisabled={isUploading}
              onClick={() => collectionInputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault();
                setDragTarget('collection');
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  return;
                }

                setDragTarget(null);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (dragTarget !== 'collection') {
                  setDragTarget('collection');
                }
              }}
              onDrop={handleCollectionDrop}
              panelClassName="flex-1 overflow-hidden bg-surface p-8 text-left transition-colors duration-300 hover:bg-surface-muted"
            >
              <div className="group relative flex h-full flex-col items-center justify-center">
                <div className="pointer-events-none relative z-10 flex flex-col items-center">
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface group-data-[active=true]:scale-110 group-data-[active=true]:border-fg-primary group-data-[active=true]:bg-fg-primary group-data-[active=true]:text-surface">
                    {isCollectionUploadActive ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <FolderUp className="h-7 w-7" />}
                  </div>
                  <h4 className="mb-2 text-lg font-bold text-fg-primary">
                    {messages.settings.shelfUpload.uploadCollectionTitle}
                  </h4>
                  <p className="max-w-[200px] text-center text-sm text-fg-secondary">
                    {isCollectionUploadActive
                      ? messages.settings.shelfUpload.uploadingDescription
                      : messages.settings.shelfUpload.uploadCollectionDescription}
                  </p>
                </div>
              </div>
            </ShelfUploadDropZone>
          </div>

          {error ? (
            <div className="border-t border-border-subtle px-6 py-4">
              <InlineNotice>{error}</InlineNotice>
            </div>
          ) : null}

          {uploadBatch.length > 0 ? (
            <div className="border-t border-border-subtle px-6 py-4">
              <InlineNotice tone={summary.tone}>
                <div className="font-semibold">
                  {isUploading
                    ? messages.settings.shelfUpload.progressTitle
                    : summary.failedCount > 0
                      ? messages.settings.shelfUpload.summaryTitle
                      : messages.settings.shelfUpload.completeTitle}
                </div>
                <div className="mt-2 text-sm">
                  {summary.successCount} {messages.settings.shelfUpload.successCountLabel} · {summary.failedCount}{' '}
                  {messages.settings.shelfUpload.failedCountLabel} · {summary.remainingCount}{' '}
                  {messages.settings.shelfUpload.remainingCountLabel}
                </div>
              </InlineNotice>

              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto">
                {uploadBatch.map((item, index) => (
                  <div
                    key={`${item.sourcePath}-${item.size}-${index}`}
                    className="rounded-2xl border border-border-subtle bg-surface-muted px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-fg-primary">{item.sourcePath}</div>
                        <div className="mt-1 text-xs text-fg-secondary">
                          {messages.settings.shelfUpload.sizeLabel}: {formatUploadFileSize(item.size)}
                        </div>
                        {item.storedPath ? (
                          <div className="mt-1 truncate text-xs text-fg-secondary">
                            {messages.settings.shelfUpload.savedToLabel}: {item.storedPath}
                          </div>
                        ) : null}
                        {item.error ? <div className="mt-1 text-xs text-red-700">{item.error}</div> : null}
                      </div>

                      <div className="shrink-0 text-xs font-medium text-fg-secondary">
                        {item.status === 'uploading' ? messages.settings.shelfUpload.uploadingStatus : null}
                        {item.status === 'success' ? messages.settings.shelfUpload.successStatus : null}
                        {item.status === 'failed' ? messages.settings.shelfUpload.failedStatus : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
