import {useEffect, useRef, useState, type DragEvent} from 'react';

import {AnimatePresence, motion} from 'motion/react';
import {FileUp, FolderUp, LoaderCircle, X} from 'lucide-react';

import type {Shelf, UploadedShelfFile} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

interface ShelfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  shelf: Shelf | null;
}

export function ShelfUploadModal({isOpen, onClose, shelf}: ShelfUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragState, setDragState] = useState<'idle' | 'active'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<UploadedShelfFile | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setDragState('idle');
      setError(null);
      setIsUploading(false);
      setUploadedFile(null);
    }
  }, [isOpen]);

  if (!isOpen || !shelf) {
    return null;
  }

  async function uploadFile(file: File) {
    if (!file) {
      return;
    }

    setError(null);
    setUploadedFile(null);
    setIsUploading(true);

    try {
      const result = await libraryGateway.uploadShelfFile(shelf.id, file);
      setUploadedFile(result);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : messages.settings.shelfUpload.failed);
    } finally {
      setIsUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragState('idle');

    const files = event.dataTransfer.files;

    if (files.length !== 1) {
      setError(messages.settings.shelfUpload.singleFileError);
      return;
    }

    void uploadFile(files[0]);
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
                const file = event.target.files?.[0];

                if (file) {
                  void uploadFile(file);
                }
              }}
              type="file"
            />

            <button
              className={`flex-1 border-b border-border-subtle bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted md:border-b-0 md:border-r ${
                dragState === 'active' ? 'bg-accent-soft' : ''
              }`}
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault();
                setDragState('active');
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  return;
                }

                setDragState('idle');
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (dragState !== 'active') {
                  setDragState('active');
                }
              }}
              onDrop={handleDrop}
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

            <div className="flex-1 cursor-pointer overflow-hidden bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted">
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
            </div>
          </div>

          {error ? (
            <div className="border-t border-border-subtle px-6 py-4">
              <InlineNotice>{error}</InlineNotice>
            </div>
          ) : null}

          {uploadedFile ? (
            <div className="border-t border-border-subtle px-6 py-4">
              <InlineNotice tone="success">
                <div className="font-semibold">{messages.settings.shelfUpload.completeTitle}</div>
                <div className="mt-2">{messages.settings.shelfUpload.fileLabel}: {uploadedFile.fileName}</div>
                <div className="mt-1">{messages.settings.shelfUpload.savedToLabel}: {uploadedFile.storedPath}</div>
                <div className="mt-1">{messages.settings.shelfUpload.sizeLabel}: {formatFileSize(uploadedFile.size)}</div>
              </InlineNotice>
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
