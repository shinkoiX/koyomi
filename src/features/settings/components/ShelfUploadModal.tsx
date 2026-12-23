import {AnimatePresence, LayoutGroup, motion} from 'motion/react';
import {X} from 'lucide-react';

import type {SettingsShelfCard} from '@/features/library/models/types';
import {getShelfUploadAccept} from '@/features/library/models/shelfFileCompatibility';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {useShelfUploadViewModel} from '../hooks/useShelfUploadViewModel';

import {CollectionUploadCard, FileUploadCard} from './ShelfUploadActionCard';
import {ShelfUploadPathPicker} from './ShelfUploadPathPicker';
import {ShelfUploadQueuePanel} from './ShelfUploadQueuePanel';

interface ShelfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCatalogRefresh: () => Promise<void>;
  onNotificationCreated?: () => void;
  shelf: SettingsShelfCard | null;
}

export function ShelfUploadModal({
  isOpen,
  onClose,
  onCatalogRefresh,
  onNotificationCreated,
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
    isLoadingUploadCollections,
    selectedUploadPath,
    setDragTarget,
    setSelectedUploadPath,
    summary,
    uploadPathOptions,
    uploadTarget,
    uploadBatch,
  } = useShelfUploadViewModel({
    isOpen,
    onCatalogRefresh,
    onNotificationCreated,
    shelfBookType: shelf?.bookType ?? null,
    shelfId: shelf?.id ?? null,
    shelfName: shelf?.name ?? null,
    shelfUploadsPath: shelf?.uploadsPath ?? null,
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
          <div className="flex items-center justify-between gap-4 border-b border-border-subtle p-6">
            <div className="min-w-0">
              <h3 className="text-xl font-bold text-fg-primary">
                {messages.settings.shelfUpload.titlePrefix} {shelf.name}
              </h3>
              <ShelfUploadPathPicker
                isDisabled={isUploading}
                isLoading={isLoadingUploadCollections}
                onSelectPath={setSelectedUploadPath}
                pathOptions={uploadPathOptions}
                rootPath={shelf.uploadsPath}
                selectedPath={selectedUploadPath}
              />
            </div>
            <button
              className="shrink-0 rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
              onClick={onClose}
              title={messages.common.close}
              type="button"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {error ? (
            <div className="border-b border-border-subtle px-6 py-3 text-sm text-danger">
              {error}
            </div>
          ) : null}

          <LayoutGroup>
            <div className="flex h-[520px] min-h-0 flex-col md:h-[440px] md:flex-row">
              <input
                ref={fileInputRef}
                accept={getShelfUploadAccept(shelf.bookType) + ',.json'}
                className="hidden"
                onChange={handleFileInputChange}
                type="file"
                multiple
              />

              <input
                ref={collectionInputRef}
                accept={getShelfUploadAccept(shelf.bookType) + ',.json'}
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
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
