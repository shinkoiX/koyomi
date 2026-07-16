import {useRef, type ChangeEvent, type DragEvent} from 'react';

import {messages} from '@/i18n';

import {collectCollectionCandidates, toFiles} from '../models/shelfUploadDrop';
import {getUploadSourcePath, type ShelfUploadTarget, type UploadCandidate} from '../models/shelfUpload';

export function useShelfUploadInputHandlers({
  setDragTarget,
  setError,
  startUpload,
}: {
  setDragTarget: (target: 'files' | 'collection' | null) => void;
  setError: (error: string | null) => void;
  startUpload: (target: ShelfUploadTarget, candidates: UploadCandidate[]) => Promise<void>;
}) {
  const collectionInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const files = toFiles(event.target.files);

    if (files.length > 0) {
      void startUpload('files', files.map((file) => ({file, sourcePath: file.name})));
    }
  }

  function handleCollectionInputChange(event: ChangeEvent<HTMLInputElement>) {
    const candidates = toFiles(event.target.files).map((file) => ({
      file,
      sourcePath: getUploadSourcePath(file),
    }));

    if (candidates.length === 0) {
      setError(messages.settings.shelfUpload.emptyCollection);
      return;
    }

    void startUpload('collection', candidates);
  }

  function handleFileDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragTarget(null);

    const files = toFiles(event.dataTransfer.files);

    if (files.length > 0) {
      void startUpload('files', files.map((file) => ({file, sourcePath: file.name})));
    }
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

    void startUpload('collection', candidates.items);
  }

  return {
    collectionInputRef,
    fileInputRef,
    handleCollectionDrop,
    handleCollectionInputChange,
    handleFileDrop,
    handleFileInputChange,
  };
}
