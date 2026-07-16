import {useCallback, useState} from 'react';

import type {
  SettingsShelfCard,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {
  defaultCreateShelfFormValues,
  type CreateShelfFormValues,
} from '@/features/settings/models/shelfManagement';
import {messages} from '@/i18n';

export function useEditShelfForm({
  onDeleteShelf,
  onUpdateShelf,
  shelves,
}: {
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
  shelves: SettingsShelfCard[];
}) {
  const [activeShelfId, setActiveShelfId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formValues, setFormValues] =
    useState<CreateShelfFormValues>(defaultCreateShelfFormValues);
  const activeShelf = shelves.find((shelf) => shelf.id === activeShelfId) ?? null;
  const close = useCallback(() => {
    setActiveShelfId(null);
    setError(null);
  }, []);

  function open(shelfId: string) {
    const shelf = shelves.find((entry) => entry.id === shelfId);

    if (!shelf) {
      return;
    }

    setError(null);
    setFormValues({
      bookType: shelf.bookType,
      name: shelf.name,
      uploadsPath: shelf.uploadsPath,
      watchedPath: shelf.watchedPath,
    });
    setActiveShelfId(shelfId);
  }

  async function submit() {
    if (!activeShelfId) {
      return;
    }

    const name = formValues.name.trim();
    const uploadsPath = formValues.uploadsPath.trim();

    if (!name || !uploadsPath) {
      setError(messages.settings.shelfForm.requiredFields);
      return;
    }

    try {
      setError(null);
      await onUpdateShelf(activeShelfId, {
        bookType: formValues.bookType,
        name,
        uploadsPath,
        watchedPath: formValues.watchedPath.trim(),
      });
      close();
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    }
  }

  async function deleteActiveShelf() {
    if (!activeShelfId || !globalThis.confirm(messages.settings.shelfForm.deleteConfirm)) {
      return;
    }

    try {
      setError(null);
      await onDeleteShelf(activeShelfId);
      close();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    }
  }

  return {
    activeShelf,
    close,
    deleteActiveShelf,
    error,
    formValues,
    open,
    setBookType: (bookType: CreateShelfFormValues['bookType']) =>
      setFormValues((current) => ({...current, bookType})),
    setName: (name: string) => setFormValues((current) => ({...current, name})),
    setUploadsPath: (uploadsPath: string) =>
      setFormValues((current) => ({...current, uploadsPath})),
    setWatchedPath: (watchedPath: string) =>
      setFormValues((current) => ({...current, watchedPath})),
    submit,
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error && error.message ? error.message : messages.common.requestFailed;
}
