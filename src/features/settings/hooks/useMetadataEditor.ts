import {useState} from 'react';

import type {BookMetadataSnapshot, MetadataBookItem} from '@/features/library/models/types';
import {buildEmptyMetadataDraft} from '@/features/settings/models/metadataColumns';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useMetadataEditor({onBookUpdated}: {onBookUpdated: (book: MetadataBookItem) => void}) {
  const [editingBook, setEditingBook] = useState<MetadataBookItem | null>(null);
  const [metadataDraft, setMetadataDraft] = useState<BookMetadataSnapshot>(() => buildEmptyMetadataDraft());
  const [editErrorMessage, setEditErrorMessage] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  function openMetadataEditor(book: MetadataBookItem) {
    setEditingBook(book);
    setMetadataDraft(book.currentMetadata);
    setEditErrorMessage(null);
  }

  function closeMetadataEditor() {
    if (isSavingEdit) {
      return;
    }

    setEditingBook(null);
    setMetadataDraft(buildEmptyMetadataDraft());
    setEditErrorMessage(null);
  }

  function updateMetadataDraftValue(key: keyof BookMetadataSnapshot, value: string) {
    setMetadataDraft((current) => ({
      ...current,
      [key]: value,
    }));
    setEditErrorMessage(null);
  }

  async function saveMetadataEditor() {
    if (!editingBook) {
      return;
    }

    setIsSavingEdit(true);
    setEditErrorMessage(null);

    try {
      const updatedBook = await libraryGateway.updateMetadataBook(editingBook.bookFileId, metadataDraft);

      onBookUpdated(updatedBook);
      setEditingBook(null);
      setMetadataDraft(buildEmptyMetadataDraft());
    } catch (error) {
      setEditErrorMessage(error instanceof Error ? error.message : messages.settings.metadataForm.saveFailed);
    } finally {
      setIsSavingEdit(false);
    }
  }

  return {
    closeMetadataEditor,
    editErrorMessage,
    editingBook,
    isSavingEdit,
    metadataDraft,
    openMetadataEditor,
    saveMetadataEditor,
    updateMetadataDraftValue,
  };
}
