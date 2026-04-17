import {AnimatePresence, LayoutGroup, motion} from 'motion/react';
import {X} from 'lucide-react';

import type {Shelf} from '@/features/library/models/types';
import {messages} from '@/i18n';
import type {ScanFeedback} from '@/features/settings/models/shelfManagement';
import {themeClasses} from '@/theme/tokens';

import {useShelfUploadViewModel} from '../hooks/useShelfUploadViewModel';

import {CollectionUploadCard, FileUploadCard} from './ShelfUploadActionCard';
import {InlineNotice} from './SettingsPrimitives';
import {ShelfUploadQueuePanel} from './ShelfUploadQueuePanel';

interface ShelfUploadModalProps {
  canScan: boolean;
  isOpen: boolean;
  isScanningShelf: boolean;
  onClose: () => void;
  onScanShelf: () => void;
  scanFeedback: ScanFeedback | null;
  shelf: Shelf | null;
}

export function ShelfUploadModal({
  canScan,
  isOpen,
  isScanningShelf,
  onClose,
  onScanShelf,
  scanFeedback,
  shelf,
}: ShelfUploadModalProps) {
  const {
    collectionInputRef,
    dragTarget,
    dismissUploadResult,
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
  const hasUploadQueue = uploadBatch.length > 0;
  const activeUploadTarget = uploadTarget ?? 'files';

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
          className="flex max-h-[calc(100vh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-surface shadow-2xl"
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

          <LayoutGroup>
            <div className="flex h-[520px] min-h-0 flex-col md:h-[440px] md:flex-row">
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

              {hasUploadQueue ? (
                <div className="flex h-56 shrink-0 flex-col md:h-auto md:min-h-0 md:flex-1 md:shrink">
                  {activeUploadTarget === 'files' ? (
                    <FileUploadCard
                      dragTarget={dragTarget}
                      fileInputRef={fileInputRef}
                      isDisabled={isUploading}
                      isUploadActive={isFileUploadActive}
                      onDragTargetChange={setDragTarget}
                      onFileDrop={handleFileDrop}
                    />
                  ) : null}

                  {activeUploadTarget === 'collection' ? (
                    <CollectionUploadCard
                      collectionInputRef={collectionInputRef}
                      dragTarget={dragTarget}
                      isDisabled={isUploading}
                      isUploadActive={isCollectionUploadActive}
                      onCollectionDrop={handleCollectionDrop}
                      onDragTargetChange={setDragTarget}
                    />
                  ) : null}
                </div>
              ) : (
                <>
                  <FileUploadCard
                    dragTarget={dragTarget}
                    fileInputRef={fileInputRef}
                    isDisabled={isUploading}
                    isUploadActive={isFileUploadActive}
                    onDragTargetChange={setDragTarget}
                    onFileDrop={handleFileDrop}
                  />

                  <CollectionUploadCard
                    collectionInputRef={collectionInputRef}
                    dragTarget={dragTarget}
                    isDisabled={isUploading}
                    isUploadActive={isCollectionUploadActive}
                    onCollectionDrop={handleCollectionDrop}
                    onDragTargetChange={setDragTarget}
                  />
                </>
              )}

              <AnimatePresence initial={false}>
                {hasUploadQueue ? (
                  <motion.div
                    key="shelf-upload-queue"
                    animate={{opacity: 1, x: 0}}
                    className="min-h-0 flex-1 md:w-[360px] md:flex-none"
                    exit={{opacity: 0, x: 24}}
                    initial={{opacity: 0, x: 24}}
                    transition={{duration: 0.35}}
                  >
                    <ShelfUploadQueuePanel
                      isUploading={isUploading}
                      onDismiss={dismissUploadResult}
                      summary={summary}
                      uploadBatch={uploadBatch}
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </LayoutGroup>

          <div className="space-y-3 border-t border-border-subtle px-6 py-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-fg-secondary">
                {canScan
                  ? messages.settings.shelfScan.uploadDescription
                  : messages.settings.shelfScan.currentUnsupported}
              </p>
              <button
                className={`rounded-full px-5 py-2 text-sm font-semibold ${
                  canScan && !isUploading
                    ? themeClasses.primaryButton
                    : 'cursor-not-allowed rounded-full bg-surface-muted px-5 py-2 text-sm font-semibold text-fg-tertiary'
                }`}
                disabled={!canScan || isUploading || isScanningShelf}
                onClick={() => void onScanShelf()}
                type="button"
              >
                {isScanningShelf
                  ? messages.settings.shelfScan.scanningAction
                  : messages.settings.shelfScan.currentAction}
              </button>
            </div>

            {scanFeedback ? <InlineNotice tone={scanFeedback.tone}>{scanFeedback.message}</InlineNotice> : null}
            {error ? <InlineNotice tone="danger">{error}</InlineNotice> : null}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
