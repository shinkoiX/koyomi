import {useRef, useState, type ChangeEvent, type DragEvent} from 'react';

import type {BrowserEpubOpenPhase} from '../models/browserEpubTypes';
import {temporaryEpubMessages} from '../messages';

interface TemporaryEpubUploadCardProps {
  error: string;
  isOpening: boolean;
  onDropFiles: (dataTransfer: DataTransfer) => void;
  onOpenFiles: (files: File[]) => void;
  openingProgress: {current: number; total: number};
  phase: BrowserEpubOpenPhase | null;
}

export function TemporaryEpubUploadCard({
  error,
  isOpening,
  onDropFiles,
  onOpenFiles,
  openingProgress,
  phase,
}: TemporaryEpubUploadCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const status = isOpening
    ? `${openingProgress.current}/${openingProgress.total} · ${temporaryEpubMessages.opening[phase ?? 'reading']}`
    : temporaryEpubMessages.drop;

  return (
    <div className="flex w-full items-center justify-center">
      <div
        aria-busy={isOpening}
        className={`flex min-h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
          isDragging ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-surface-muted/50'
        }`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={(event) => {
          if (hasDraggedFiles(event)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          dragDepthRef.current = 0;
          setIsDragging(false);

          if (!isOpening) {
            onDropFiles(event.dataTransfer);
          }
        }}
      >
        <span className="mb-3 text-xs font-bold tracking-tight text-fg-tertiary">
          EPUB
        </span>
        <p className="mb-4 text-sm font-medium text-fg-secondary">
          {status}
        </p>
        <input
          accept=".epub,application/epub+zip"
          className="hidden"
          disabled={isOpening}
          onChange={handleInputChange}
          multiple
          ref={fileInputRef}
          type="file"
        />
        <input
          className="hidden"
          disabled={isOpening}
          onChange={handleInputChange}
          multiple
          ref={(element) => {
            folderInputRef.current = element;
            element?.setAttribute('webkitdirectory', '');
            element?.setAttribute('directory', '');
          }}
          type="file"
        />
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            className="rounded-full border border-border-subtle bg-surface px-6 py-2.5 text-sm font-semibold text-fg-secondary shadow-sm transition-all hover:border-accent-soft hover:bg-accent-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isOpening}
            onClick={() => fileInputRef.current?.click()}
            type="button"
          >
            {temporaryEpubMessages.chooseFiles}
          </button>
          <button
            className="rounded-full border border-border-subtle bg-surface px-6 py-2.5 text-sm font-semibold text-fg-secondary shadow-sm transition-all hover:border-accent-soft hover:bg-accent-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isOpening}
            onClick={() => folderInputRef.current?.click()}
            type="button"
          >
            {temporaryEpubMessages.chooseFolder}
          </button>
        </div>
        {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      </div>
    </div>
  );

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    if (!hasDraggedFiles(event)) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!hasDraggedFiles(event)) {
      return;
    }

    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);

    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.currentTarget.files;
    const files = fileList ? Array.from<File>(fileList) : [];
    event.currentTarget.value = '';

    if (files.length) {
      onOpenFiles(files);
    }
  }
}

function hasDraggedFiles(event: DragEvent<HTMLElement>) {
  return Array.from(event.dataTransfer.types).includes('Files');
}
