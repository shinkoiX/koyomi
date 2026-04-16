import {FileUp, FolderUp, LoaderCircle} from 'lucide-react';
import type {DragEventHandler, ReactNode, RefObject} from 'react';

import {messages} from '@/i18n';

import {ShelfUploadDropZone} from './ShelfUploadDropZone';

type ShelfUploadDragTarget = 'files' | 'collection' | null;

interface FileUploadCardProps {
  dragTarget: ShelfUploadDragTarget;
  fileInputRef: RefObject<HTMLInputElement | null>;
  isDisabled: boolean;
  isUploadActive: boolean;
  onDragTargetChange: (target: ShelfUploadDragTarget) => void;
  onFileDrop: DragEventHandler<HTMLButtonElement>;
}

interface CollectionUploadCardProps {
  collectionInputRef: RefObject<HTMLInputElement | null>;
  dragTarget: ShelfUploadDragTarget;
  isDisabled: boolean;
  isUploadActive: boolean;
  onCollectionDrop: DragEventHandler<HTMLButtonElement>;
  onDragTargetChange: (target: ShelfUploadDragTarget) => void;
}

export function FileUploadCard({
  dragTarget,
  fileInputRef,
  isDisabled,
  isUploadActive,
  onDragTargetChange,
  onFileDrop,
}: FileUploadCardProps) {
  return (
    <ShelfUploadDropZone
      isActive={dragTarget === 'files'}
      isDisabled={isDisabled}
      layoutId="shelf-upload-files"
      onClick={() => fileInputRef.current?.click()}
      onDragEnter={(event) => {
        event.preventDefault();
        onDragTargetChange('files');
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
          return;
        }

        onDragTargetChange(null);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (dragTarget !== 'files') {
          onDragTargetChange('files');
        }
      }}
      onDrop={onFileDrop}
      panelClassName="flex-1 border-b border-border-subtle bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted md:border-b-0 md:border-r"
    >
      <UploadCardContent
        description={
          isUploadActive
            ? messages.settings.shelfUpload.uploadingDescription
            : messages.settings.shelfUpload.uploadBooksDescription
        }
        icon={isUploadActive ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <FileUp className="h-7 w-7" />}
        title={messages.settings.shelfUpload.uploadBooksTitle}
      />
    </ShelfUploadDropZone>
  );
}

export function CollectionUploadCard({
  collectionInputRef,
  dragTarget,
  isDisabled,
  isUploadActive,
  onCollectionDrop,
  onDragTargetChange,
}: CollectionUploadCardProps) {
  return (
    <ShelfUploadDropZone
      isActive={dragTarget === 'collection'}
      isDisabled={isDisabled}
      layoutId="shelf-upload-collection"
      onClick={() => collectionInputRef.current?.click()}
      onDragEnter={(event) => {
        event.preventDefault();
        onDragTargetChange('collection');
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
          return;
        }

        onDragTargetChange(null);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (dragTarget !== 'collection') {
          onDragTargetChange('collection');
        }
      }}
      onDrop={onCollectionDrop}
      panelClassName="flex-1 overflow-hidden bg-surface p-8 text-left transition-colors duration-300 hover:bg-surface-muted"
    >
      <UploadCardContent
        description={
          isUploadActive
            ? messages.settings.shelfUpload.uploadingDescription
            : messages.settings.shelfUpload.uploadCollectionDescription
        }
        icon={isUploadActive ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <FolderUp className="h-7 w-7" />}
        title={messages.settings.shelfUpload.uploadCollectionTitle}
      />
    </ShelfUploadDropZone>
  );
}

function UploadCardContent({
  description,
  icon,
  title,
}: {
  description: string;
  icon: ReactNode;
  title: string;
}) {
  return (
    <div className="group relative flex h-full cursor-pointer flex-col items-center justify-center overflow-hidden">
      <div className="pointer-events-none relative z-10 flex flex-col items-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface group-data-[active=true]:scale-110 group-data-[active=true]:border-fg-primary group-data-[active=true]:bg-fg-primary group-data-[active=true]:text-surface">
          {icon}
        </div>
        <h4 className="mb-2 text-lg font-bold text-fg-primary">{title}</h4>
        <p className="max-w-[200px] text-center text-sm text-fg-secondary">{description}</p>
      </div>
    </div>
  );
}
