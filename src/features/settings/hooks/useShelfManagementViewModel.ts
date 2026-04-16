import {useCallback, useState} from 'react';

import type {CreateShelfRequest, Shelf, ShelfBooksByShelfId, UpdateShelfRequest} from '@/features/library/models/types';
import {toShelfCard} from '@/features/library/models/shelfPresentation';
import type {
  CreateShelfFormValues,
  ShelfListItem,
} from '@/features/settings/models/shelfManagement';
import {buildShelfUploadsPath, defaultCreateShelfFormValues} from '@/features/settings/models/shelfManagement';

interface UseShelfManagementViewModelOptions {
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
}

export function useShelfManagementViewModel({
  shelves,
  shelfBooksByShelfId,
  isCreatingShelf,
  isDeletingShelf,
  isUpdatingShelf,
  onCreateShelf,
  onDeleteShelf,
  onUpdateShelf,
}: UseShelfManagementViewModelOptions) {
  const [activeUploadShelfId, setActiveUploadShelfId] = useState<string | null>(null);
  const [activeShelfSettingsId, setActiveShelfSettingsId] = useState<string | null>(null);
  const [editShelfError, setEditShelfError] = useState<string | null>(null);
  const [editShelfFormValues, setEditShelfFormValues] = useState<CreateShelfFormValues>(defaultCreateShelfFormValues);
  const [isCreateShelfOpen, setIsCreateShelfOpen] = useState(false);
  const [isCreateShelfUploadsPathCustomized, setIsCreateShelfUploadsPathCustomized] = useState(false);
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
    setIsCreateShelfUploadsPathCustomized(false);
    setIsCreateShelfOpen(true);
  }, []);

  const closeCreateShelfModal = useCallback(() => {
    setCreateShelfError(null);
    setIsCreateShelfUploadsPathCustomized(false);
    setIsCreateShelfOpen(false);
  }, []);

  const closeShelfSettingsModal = useCallback(() => {
    setActiveShelfSettingsId(null);
    setEditShelfError(null);
  }, []);

  function updateCreateShelfFormValue<Key extends keyof CreateShelfFormValues>(
    key: Key,
    value: CreateShelfFormValues[Key],
  ) {
    setCreateShelfFormValues((current) => ({...current, [key]: value}));
  }

  function updateEditShelfFormValue<Key extends keyof CreateShelfFormValues>(
    key: Key,
    value: CreateShelfFormValues[Key],
  ) {
    setEditShelfFormValues((current) => ({...current, [key]: value}));
  }

  async function submitCreateShelf() {
    const name = createShelfFormValues.name.trim();
    const watchedPath = createShelfFormValues.watchedPath.trim();
    const uploadsPath = createShelfFormValues.uploadsPath.trim();

    if (!name || !uploadsPath) {
      setCreateShelfError('Shelf name and uploads path are required.');
      return;
    }

    try {
      setCreateShelfError(null);
      await onCreateShelf({
        name,
        bookType: createShelfFormValues.bookType,
        watchedPath,
        uploadsPath,
      });
      closeCreateShelfModal();
      setCreateShelfFormValues(defaultCreateShelfFormValues);
      setIsCreateShelfUploadsPathCustomized(false);
    } catch (error) {
      setCreateShelfError(getErrorMessage(error));
    }
  }

  async function submitShelfSettings() {
    if (!activeShelfSettingsId) {
      return;
    }

    const name = editShelfFormValues.name.trim();
    const watchedPath = editShelfFormValues.watchedPath.trim();
    const uploadsPath = editShelfFormValues.uploadsPath.trim();

    if (!name || !uploadsPath) {
      setEditShelfError('Shelf name and uploads path are required.');
      return;
    }

    try {
      setEditShelfError(null);
      await onUpdateShelf(activeShelfSettingsId, {
        name,
        bookType: editShelfFormValues.bookType,
        watchedPath,
        uploadsPath,
      });
      closeShelfSettingsModal();
    } catch (error) {
      setEditShelfError(getErrorMessage(error));
    }
  }

  async function deleteActiveShelf() {
    if (!activeShelfSettingsId) {
      return;
    }

    if (!globalThis.confirm('Delete this shelf?')) {
      return;
    }

    try {
      setEditShelfError(null);
      await onDeleteShelf(activeShelfSettingsId);
      closeShelfSettingsModal();
    } catch (error) {
      setEditShelfError(getErrorMessage(error));
    }
  }

  function openShelfSettingsModal(shelfId: string) {
    const shelf = shelves.find((entry) => entry.id === shelfId);

    if (!shelf) {
      return;
    }

    setEditShelfError(null);
    setEditShelfFormValues({
      name: shelf.name,
      bookType: shelf.bookType,
      watchedPath: shelf.watchedPath,
      uploadsPath: shelf.uploadsPath,
    });
    setActiveShelfSettingsId(shelfId);
  }

  return {
    activeShelfSettings,
    activeUploadShelf,
    closeCreateShelfModal,
    closeShelfSettingsModal,
    closeUploadModal: () => setActiveUploadShelfId(null),
    createShelfError,
    createShelfFormValues,
    deleteActiveShelf,
    editShelfError,
    editShelfFormValues,
    isCreateShelfOpen,
    isCreatingShelf,
    isDeletingShelf,
    isUpdatingShelf,
    openCreateShelfModal,
    openShelfSettingsModal,
    openUploadModal: setActiveUploadShelfId,
    setCreateShelfBookType: (bookType: CreateShelfFormValues['bookType']) =>
      updateCreateShelfFormValue('bookType', bookType),
    setCreateShelfName: (name: string) => {
      setCreateShelfFormValues((current) => ({
        ...current,
        name,
        uploadsPath: isCreateShelfUploadsPathCustomized ? current.uploadsPath : buildShelfUploadsPath(name),
      }));
    },
    setCreateShelfUploadsPath: (uploadsPath: string) => {
      setIsCreateShelfUploadsPathCustomized(normalizePath(uploadsPath) !== normalizePath(buildShelfUploadsPath(createShelfFormValues.name)));
      updateCreateShelfFormValue('uploadsPath', uploadsPath);
    },
    setCreateShelfWatchedPath: (watchedPath: string) =>
      updateCreateShelfFormValue('watchedPath', watchedPath),
    setEditShelfBookType: (bookType: CreateShelfFormValues['bookType']) =>
      updateEditShelfFormValue('bookType', bookType),
    setEditShelfName: (name: string) => updateEditShelfFormValue('name', name),
    setEditShelfUploadsPath: (uploadsPath: string) =>
      updateEditShelfFormValue('uploadsPath', uploadsPath),
    setEditShelfWatchedPath: (watchedPath: string) =>
      updateEditShelfFormValue('watchedPath', watchedPath),
    shelfListItems,
    submitCreateShelf,
    submitShelfSettings,
  };
}

function toShelfListItem(shelf: Shelf, count: number): ShelfListItem {
  const shelfCard = toShelfCard(shelf, count);

  return {
    ...shelfCard,
    watchedPath: shelf.watchedPath,
    uploadsPath: shelf.uploadsPath,
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Failed to create shelf.';
}

function normalizePath(value: string) {
  return value.trim().replace(/\/+/g, '/');
}
