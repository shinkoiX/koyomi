import {useEffect, useRef, useState, type DragEvent} from 'react';

import {AnimatePresence, motion} from 'motion/react';
import {FileUp, FolderUp, LoaderCircle, X} from 'lucide-react';

import type {Shelf} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

interface ShelfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  shelf: Shelf | null;
}

interface UploadBatchItem {
  error: string | null;
  size: number;
  sourcePath: string;
  status: 'pending' | 'uploading' | 'success' | 'failed';
  storedPath: string | null;
}

interface UploadCandidate {
  file: File;
  sourcePath: string;
}

export function ShelfUploadModal({isOpen, onClose, shelf}: ShelfUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const collectionInputRef = useRef<HTMLInputElement>(null);
  const [dragTarget, setDragTarget] = useState<'files' | 'collection' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadBatch, setUploadBatch] = useState<UploadBatchItem[]>([]);

  useEffect(() => {
    const collectionInput = collectionInputRef.current;

    if (!collectionInput) {
      return;
    }

    collectionInput.setAttribute('webkitdirectory', '');
    collectionInput.setAttribute('directory', '');
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setDragTarget(null);
      setError(null);
      setIsUploading(false);
      setUploadBatch([]);
    }
  }, [isOpen]);

  if (!isOpen || !shelf) {
    return null;
  }

  const completedCount = uploadBatch.filter((item) => item.status === 'success' || item.status === 'failed').length;
  const failedCount = uploadBatch.filter((item) => item.status === 'failed').length;
  const remainingCount = uploadBatch.length - completedCount;
  const successCount = uploadBatch.filter((item) => item.status === 'success').length;
  const summaryTone = isUploading || failedCount > 0 ? 'muted' : 'success';

  async function uploadFiles(candidates: UploadCandidate[]) {
    if (candidates.length === 0) {
      return;
    }

    setError(null);
    setIsUploading(true);
    setUploadBatch(
      candidates.map((candidate) => ({
        error: null,
        size: candidate.file.size,
        sourcePath: candidate.sourcePath,
        status: 'pending',
        storedPath: null,
      })),
    );

    try {
      for (const [index, candidate] of candidates.entries()) {
        setUploadBatch((current) =>
          current.map((item, itemIndex) =>
            itemIndex === index
              ? {
                  ...item,
                  status: 'uploading',
                }
              : item,
          ),
        );

        try {
          const result = await libraryGateway.uploadShelfFile(shelf.id, candidate.file, {
            relativePath: candidate.sourcePath,
          });

          setUploadBatch((current) =>
            current.map((item, itemIndex) =>
              itemIndex === index
                ? {
                    ...item,
                    size: result.size,
                    status: 'success',
                    storedPath: result.storedPath,
                  }
                : item,
            ),
          );
        } catch (uploadError) {
          const uploadErrorMessage =
            uploadError instanceof Error ? uploadError.message : messages.settings.shelfUpload.failed;

          setUploadBatch((current) =>
            current.map((item, itemIndex) =>
              itemIndex === index
                ? {
                    ...item,
                    error: uploadErrorMessage,
                    status: 'failed',
                  }
                : item,
            ),
          );
        }
      }
    } finally {
      setIsUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleFileDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragTarget(null);

    const files = toFiles(event.dataTransfer.files);

    if (files.length === 0) {
      return;
    }

    void uploadFiles(files.map((file) => ({file, sourcePath: file.name})));
  }

  async function handleCollectionDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragTarget(null);

    const candidates = await collectCollectionCandidates(
      Array.from(event.dataTransfer.items ?? []),
      event.dataTransfer.files,
    );

    if (candidates.success === false) {
      setError(candidates.error);
      return;
    }

    if (candidates.items.length === 0) {
      setError(messages.settings.shelfUpload.emptyCollection);
      return;
    }

    void uploadFiles(candidates.items);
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
              onChange={(event) => {
                const files = toFiles(event.target.files);

                if (files.length > 0) {
                  void uploadFiles(files.map((file) => ({file, sourcePath: file.name})));
                }
              }}
              type="file"
              multiple
            />

            <input
              ref={collectionInputRef}
              className="hidden"
              onChange={(event) => {
                const files = toFiles(event.target.files);
                const candidates = files.map((file) => ({
                  file,
                  sourcePath: getUploadSourcePath(file),
                }));

                if (candidates.length === 0) {
                  setError(messages.settings.shelfUpload.emptyCollection);
                  return;
                }

                void uploadFiles(candidates);
              }}
              type="file"
            />

            <button
              className={`flex-1 border-b border-border-subtle bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted md:border-b-0 md:border-r ${
                dragTarget === 'files' ? 'bg-accent-soft' : ''
              }`}
              disabled={isUploading}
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
              type="button"
            >
              <div className="group relative flex h-full cursor-pointer flex-col items-center justify-center overflow-hidden">
                <div className="pointer-events-none relative z-10 flex flex-col items-center">
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface">
                    {isUploading ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <FileUp className="h-7 w-7" />}
                  </div>
                  <h4 className="mb-2 text-lg font-bold text-fg-primary">
                    {messages.settings.shelfUpload.uploadBooksTitle}
                  </h4>
                  <p className="max-w-[200px] text-center text-sm text-fg-secondary">
                    {isUploading
                      ? messages.settings.shelfUpload.uploadingDescription
                      : messages.settings.shelfUpload.uploadBooksDescription}
                  </p>
                </div>
              </div>
            </button>

            <button
              className={`flex-1 overflow-hidden bg-surface p-8 text-left transition-colors duration-300 hover:bg-surface-muted ${
                dragTarget === 'collection' ? 'bg-accent-soft' : ''
              }`}
              disabled={isUploading}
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
              onDrop={(event) => {
                void handleCollectionDrop(event);
              }}
              type="button"
            >
              <div className="group relative flex h-full flex-col items-center justify-center">
                <div className="pointer-events-none relative z-10 flex flex-col items-center">
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface">
                    <FolderUp className="h-7 w-7" />
                  </div>
                  <h4 className="mb-2 text-lg font-bold text-fg-primary">
                    {messages.settings.shelfUpload.uploadCollectionTitle}
                  </h4>
                  <p className="max-w-[200px] text-center text-sm text-fg-secondary">
                    {messages.settings.shelfUpload.uploadCollectionDescription}
                  </p>
                </div>
              </div>
            </button>
          </div>

          {error ? (
            <div className="border-t border-border-subtle px-6 py-4">
              <InlineNotice>{error}</InlineNotice>
            </div>
          ) : null}

          {uploadBatch.length > 0 ? (
            <div className="border-t border-border-subtle px-6 py-4">
              <InlineNotice tone={summaryTone}>
                <div className="font-semibold">
                  {isUploading
                    ? messages.settings.shelfUpload.progressTitle
                    : failedCount > 0
                      ? messages.settings.shelfUpload.summaryTitle
                      : messages.settings.shelfUpload.completeTitle}
                </div>
                <div className="mt-2 text-sm">
                  {successCount} {messages.settings.shelfUpload.successCountLabel} · {failedCount}{' '}
                  {messages.settings.shelfUpload.failedCountLabel} · {remainingCount}{' '}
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
                          {messages.settings.shelfUpload.sizeLabel}: {formatFileSize(item.size)}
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

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function toFiles(fileList: FileList | null) {
  return fileList ? (Array.from(fileList) as File[]) : [];
}

function getUploadSourcePath(file: File) {
  const relativePath = file.webkitRelativePath?.trim();

  return relativePath ? relativePath.replace(/\\/g, '/').replace(/\/+/g, '/') : file.name;
}

async function collectCollectionCandidates(
  items: DataTransferItem[],
  fileList: FileList,
): Promise<{success: true; items: UploadCandidate[]} | {success: false; error: string}> {
  const entries = items
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    const nestedFiles = await Promise.all(entries.map((entry) => readDroppedEntry(entry, '')));

    return {
      success: true,
      items: nestedFiles.flat().sort((left, right) => left.sourcePath.localeCompare(right.sourcePath)),
    };
  }

  const fallbackFiles = toFiles(fileList).map((file) => ({
    file,
    sourcePath: getUploadSourcePath(file),
  }));

  if (fallbackFiles.some((item) => item.file.webkitRelativePath)) {
    return {success: true, items: fallbackFiles};
  }

  return {success: false, error: messages.settings.shelfUpload.unsupportedCollectionDrop};
}

async function readDroppedEntry(
  entry: FileSystemEntry,
  parentPath: string,
): Promise<UploadCandidate[]> {
  if (entry.isFile) {
    const file = await readDroppedFile(entry as FileSystemFileEntry);

    return [
      {
        file,
        sourcePath: joinUploadPath(parentPath, file.name),
      },
    ];
  }

  if (entry.isDirectory) {
    const nextParentPath = joinUploadPath(parentPath, entry.name);
    const childEntries = await readDroppedDirectoryEntries(entry as FileSystemDirectoryEntry);
    const nestedFiles = await Promise.all(
      childEntries.map((childEntry) => readDroppedEntry(childEntry, nextParentPath)),
    );

    return nestedFiles.flat();
  }

  return [];
}

function readDroppedFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

async function readDroppedDirectoryEntries(entry: FileSystemDirectoryEntry) {
  const reader = entry.createReader();
  const entries: FileSystemEntry[] = [];

  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });

    if (batch.length === 0) {
      return entries;
    }

    entries.push(...batch);
  }
}

function joinUploadPath(parentPath: string, entryName: string) {
  return parentPath ? `${parentPath}/${entryName}` : entryName;
}
