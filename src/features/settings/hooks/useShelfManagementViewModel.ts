import {useCallback, useState} from 'react';

import type {CreateShelfRequest, Shelf, ShelfBooksByShelfId} from '@/features/library/models/types';
import {toShelfCard} from '@/features/library/models/shelfPresentation';
import type {
  CreateShelfFormValues,
  ShelfListItem,
} from '@/features/settings/models/shelfManagement';
import {defaultCreateShelfFormValues} from '@/features/settings/models/shelfManagement';

interface UseShelfManagementViewModelOptions {
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  isCreatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
}

export function useShelfManagementViewModel({
  shelves,
  shelfBooksByShelfId,
  isCreatingShelf,
  onCreateShelf,
}: UseShelfManagementViewModelOptions) {
  const [activeUploadShelfId, setActiveUploadShelfId] = useState<string | null>(null);
  const [activeShelfSettingsId, setActiveShelfSettingsId] = useState<string | null>(null);
  const [isCreateShelfOpen, setIsCreateShelfOpen] = useState(false);
  const [createShelfError, setCreateShelfError] = useState<string | null>(null);
  const [createShelfFormValues, setCreateShelfFormValues] = useState<CreateShelfFormValues>(
    defaultCreateShelfFormValues,
  );

  const shelfListItems = shelves.map((shelf) => toShelfListItem(shelf, shelfBooksByShelfId[shelf.id]?.length ?? 0));
  const activeUploadShelf = shelves.find((shelf) => shelf.id === activeUploadShelfId) ?? null;
  const activeShelfSettings = shelves.find((shelf) => shelf.id === activeShelfSettingsId) ?? null;

  const openCreateShelfModal = useCallback(() => {
    setCreateShelfError(null);
    setCreateShelfFormValues(defaultCreateShelfFormValues);
    setIsCreateShelfOpen(true);
  }, []);

  const closeCreateShelfModal = useCallback(() => {
    setCreateShelfError(null);
    setIsCreateShelfOpen(false);
  }, []);

  function updateCreateShelfFormValue<Key extends keyof CreateShelfFormValues>(
    key: Key,
    value: CreateShelfFormValues[Key],
  ) {
    setCreateShelfFormValues((current) => ({...current, [key]: value}));
  }

  async function submitCreateShelf() {
    const name = createShelfFormValues.name.trim();
    const storagePath = createShelfFormValues.storagePath.trim();

    if (!name || !storagePath) {
      setCreateShelfError('Shelf name and storage path are required.');
      return;
    }

    try {
      setCreateShelfError(null);
      await onCreateShelf({
        name,
        bookType: createShelfFormValues.bookType,
        storagePath,
      });
      closeCreateShelfModal();
      setCreateShelfFormValues(defaultCreateShelfFormValues);
    } catch (error) {
      setCreateShelfError(getErrorMessage(error));
    }
  }

  return {
    activeShelfSettings,
    activeUploadShelf,
    closeCreateShelfModal,
    closeShelfSettingsModal: () => setActiveShelfSettingsId(null),
    closeUploadModal: () => setActiveUploadShelfId(null),
    createShelfError,
    createShelfFormValues,
    isCreateShelfOpen,
    isCreatingShelf,
    openCreateShelfModal,
    openShelfSettingsModal: setActiveShelfSettingsId,
    openUploadModal: setActiveUploadShelfId,
    setCreateShelfBookType: (bookType: CreateShelfFormValues['bookType']) =>
      updateCreateShelfFormValue('bookType', bookType),
    setCreateShelfName: (name: string) => updateCreateShelfFormValue('name', name),
    setCreateShelfStoragePath: (storagePath: string) =>
      updateCreateShelfFormValue('storagePath', storagePath),
    shelfListItems,
    submitCreateShelf,
  };
}

function toShelfListItem(shelf: Shelf, count: number): ShelfListItem {
  const shelfCard = toShelfCard(shelf, count);

  return {
    ...shelfCard,
    storagePath: shelf.storagePath,
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Failed to create shelf.';
}
