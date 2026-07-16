import {useCallback, useState} from 'react';

import type {CreateShelfRequest} from '@/features/library/models/types';
import {
  buildShelfUploadsPath,
  defaultCreateShelfFormValues,
  type CreateShelfFormValues,
} from '@/features/settings/models/shelfManagement';
import {messages} from '@/i18n';

export function useCreateShelfForm(
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>,
) {
  const [error, setError] = useState<string | null>(null);
  const [formValues, setFormValues] =
    useState<CreateShelfFormValues>(defaultCreateShelfFormValues);
  const [isOpen, setIsOpen] = useState(false);
  const [isUploadsPathCustomized, setIsUploadsPathCustomized] = useState(false);

  const open = useCallback(() => {
    setError(null);
    setFormValues(defaultCreateShelfFormValues);
    setIsUploadsPathCustomized(false);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setError(null);
    setIsUploadsPathCustomized(false);
    setIsOpen(false);
  }, []);

  async function submit() {
    const name = formValues.name.trim();
    const uploadsPath = formValues.uploadsPath.trim();

    if (!name || !uploadsPath) {
      setError(messages.settings.shelfForm.requiredFields);
      return;
    }

    try {
      setError(null);
      await onCreateShelf({
        bookType: formValues.bookType,
        name,
        uploadsPath,
        watchedPath: formValues.watchedPath.trim(),
      });
      close();
      setFormValues(defaultCreateShelfFormValues);
      setIsUploadsPathCustomized(false);
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    }
  }

  return {
    close,
    error,
    formValues,
    isOpen,
    open,
    setBookType: (bookType: CreateShelfFormValues['bookType']) =>
      setFormValues((current) => ({...current, bookType})),
    setName: (name: string) => {
      setFormValues((current) => ({
        ...current,
        name,
        uploadsPath: isUploadsPathCustomized ? current.uploadsPath : buildShelfUploadsPath(name),
      }));
    },
    setUploadsPath: (uploadsPath: string) => {
      setIsUploadsPathCustomized(
        normalizePath(uploadsPath) !== normalizePath(buildShelfUploadsPath(formValues.name)),
      );
      setFormValues((current) => ({...current, uploadsPath}));
    },
    setWatchedPath: (watchedPath: string) =>
      setFormValues((current) => ({...current, watchedPath})),
    submit,
  };
}

function normalizePath(value: string) {
  return value.trim().replace(/\/+/g, '/');
}

function getErrorMessage(error: unknown) {
  return error instanceof Error && error.message ? error.message : messages.common.requestFailed;
}
