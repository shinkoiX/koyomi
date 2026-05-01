import {useCallback, useState} from 'react';

import type {
  CreateShelfRequest,
  ScanShelfResult,
  Shelf,
  ShelfBooksByShelfId,
  ShelfCollectionsByShelfId,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {selectShelfPreviewCovers} from '@/features/library/models/coverPresentation';
import {toShelfCard} from '@/features/library/models/shelfPresentation';
import {messages} from '@/i18n';
import type {
  CreateShelfFormValues,
  ScanFeedback,
  ShelfListItem,
} from '@/features/settings/models/shelfManagement';
import {
  buildShelfUploadsPath,
  defaultCreateShelfFormValues,
  isShelfScanSupported,
  summarizeScanResults,
} from '@/features/settings/models/shelfManagement';

interface UseShelfManagementViewModelOptions {
  activeScanShelfId: string | null;
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelfCollectionsByShelfId: ShelfCollectionsByShelfId;
  shelfStandaloneBooksByShelfId: ShelfBooksByShelfId;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isScanningShelves: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
}

export function useShelfManagementViewModel({
  activeScanShelfId,
  shelves,
  shelfBooksByShelfId,
  shelfCollectionsByShelfId,
  shelfStandaloneBooksByShelfId,
  isCreatingShelf,
  isDeletingShelf,
  isScanningShelves,
  isUpdatingShelf,
  onCreateShelf,
  onDeleteShelf,
  onScanShelf,
  onScanShelves,
  onUpdateShelf,
}: UseShelfManagementViewModelOptions) {
  const [activeUploadShelfId, setActiveUploadShelfId] = useState<string | null>(null);
  const [activeShelfSettingsId, setActiveShelfSettingsId] = useState<string | null>(null);
  const [editShelfError, setEditShelfError] = useState<string | null>(null);
  const [editShelfFormValues, setEditShelfFormValues] = useState<CreateShelfFormValues>(defaultCreateShelfFormValues);
  const [isCreateShelfOpen, setIsCreateShelfOpen] = useState(false);
  const [isCreateShelfUploadsPathCustomized, setIsCreateShelfUploadsPathCustomized] = useState(false);
  const [createShelfError, setCreateShelfError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<ScanFeedback | null>(null);
  const [uploadScanFeedback, setUploadScanFeedback] = useState<ScanFeedback | null>(null);
  const [createShelfFormValues, setCreateShelfFormValues] = useState<CreateShelfFormValues>(
    defaultCreateShelfFormValues,
  );

  const shelfListItems = shelves.map((shelf) =>
    toShelfListItem(
      shelf,
      shelfBooksByShelfId[shelf.id]?.length ?? 0,
      selectShelfPreviewCovers({
        books: shelfBooksByShelfId[shelf.id] ?? [],
        collections: shelfCollectionsByShelfId[shelf.id] ?? [],
        standaloneBooks: shelfStandaloneBooksByShelfId[shelf.id] ?? [],
      }),
    ),
  );
  const activeUploadShelf = shelves.find((shelf) => shelf.id === activeUploadShelfId) ?? null;
  const activeShelfSettings = shelves.find((shelf) => shelf.id === activeShelfSettingsId) ?? null;
  const supportedScanShelfIds = shelves
    .filter((shelf) => isShelfScanSupported(shelf.bookType))
    .map((shelf) => shelf.id);
  const hasUnsupportedScanShelves = shelves.some((shelf) => !isShelfScanSupported(shelf.bookType));
  const isActiveUploadShelfScanning = isScanningShelves && activeScanShelfId === activeUploadShelfId;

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

  const closeUploadModal = useCallback(() => {
    setActiveUploadShelfId(null);
    setUploadScanFeedback(null);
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
      setCreateShelfError(messages.settings.shelfForm.requiredFields);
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
      setEditShelfError(messages.settings.shelfForm.requiredFields);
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

    if (!globalThis.confirm(messages.settings.shelfForm.deleteConfirm)) {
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

  function openUploadModal(shelfId: string) {
    setActiveUploadShelfId(shelfId);
    setUploadScanFeedback(null);
  }

  async function scanSupportedShelves() {
    if (isScanningShelves) {
      return;
    }

    if (supportedScanShelfIds.length === 0) {
      setScanFeedback({
        message: messages.settings.shelfScan.noSupportedShelves,
        tone: 'muted',
      });
      return;
    }

    try {
      setScanFeedback(null);
      const results = await onScanShelves(supportedScanShelfIds);
      setScanFeedback(formatScanFeedback(results, supportedScanShelfIds.length));
    } catch (error) {
      setScanFeedback({
        message: getErrorMessage(error),
        tone: 'danger',
      });
    }
  }

  async function scanActiveUploadShelf() {
    if (!activeUploadShelf || !isShelfScanSupported(activeUploadShelf.bookType) || isScanningShelves) {
      return;
    }

    try {
      setUploadScanFeedback(null);
      const result = await onScanShelf(activeUploadShelf.id);
      setUploadScanFeedback(formatScanFeedback([result], 1));
    } catch (error) {
      setUploadScanFeedback({
        message: getErrorMessage(error),
        tone: 'danger',
      });
    }
  }

  return {
    activeShelfSettings,
    activeUploadShelf,
    activeUploadShelfCanScan: activeUploadShelf ? isShelfScanSupported(activeUploadShelf.bookType) : false,
    closeCreateShelfModal,
    closeShelfSettingsModal,
    closeUploadModal,
    createShelfError,
    createShelfFormValues,
    deleteActiveShelf,
    editShelfError,
    editShelfFormValues,
    hasSupportedScanShelves: supportedScanShelfIds.length > 0,
    hasUnsupportedScanShelves,
    isCreateShelfOpen,
    isCreatingShelf,
    isDeletingShelf,
    isScanningShelves,
    isUpdatingShelf,
    isActiveUploadShelfScanning,
    openCreateShelfModal,
    openShelfSettingsModal,
    openUploadModal,
    scanActiveUploadShelf,
    scanFeedback,
    scanSupportedShelves,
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
    uploadScanFeedback,
  };
}

function toShelfListItem(shelf: Shelf, count: number, covers: string[]): ShelfListItem {
  const shelfCard = toShelfCard(shelf, count, covers);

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

  return messages.common.requestFailed;
}

function normalizePath(value: string) {
  return value.trim().replace(/\/+/g, '/');
}

function formatScanFeedback(results: ScanShelfResult[], shelfCount: number): ScanFeedback {
  const summary = summarizeScanResults(results);
  const parts = [
    `${shelfCount} ${formatCountLabel(shelfCount, messages.settings.shelfScan.shelf, messages.settings.shelfScan.shelves)} ${messages.settings.shelfScan.scanned}`,
    `${summary.scannedFileCount} ${formatCountLabel(summary.scannedFileCount, messages.settings.shelfScan.epubFile, messages.settings.shelfScan.epubFiles)} ${messages.settings.shelfScan.checked}`,
    `${summary.importedBookCount} ${formatCountLabel(summary.importedBookCount, messages.settings.shelfScan.newBook, messages.settings.shelfScan.newBooks)}`,
  ];

  if (summary.updatedFileCount > 0) {
    parts.push(`${summary.updatedFileCount} ${formatCountLabel(summary.updatedFileCount, messages.settings.shelfScan.updatedFile, messages.settings.shelfScan.updatedFiles)}`);
  }

  if (summary.unchangedFileCount > 0) {
    parts.push(`${summary.unchangedFileCount} ${formatCountLabel(summary.unchangedFileCount, messages.settings.shelfScan.unchangedFile, messages.settings.shelfScan.unchangedFiles)} ${messages.settings.shelfScan.skipped}`);
  }

  if (summary.duplicateFileCount > 0) {
    parts.push(`${summary.duplicateFileCount} ${formatCountLabel(summary.duplicateFileCount, messages.settings.shelfScan.duplicateFile, messages.settings.shelfScan.duplicateFiles)}`);
  }

  if (summary.missingFileCount > 0) {
    parts.push(`${summary.missingFileCount} ${formatCountLabel(summary.missingFileCount, messages.settings.shelfScan.missingFile, messages.settings.shelfScan.missingFiles)}`);
  }

  if (summary.errorCount > 0) {
    parts.push(`${summary.errorCount} ${formatCountLabel(summary.errorCount, messages.settings.shelfScan.error, messages.settings.shelfScan.errors)}`);
  }

  return {
    message: parts.join(' · '),
    tone: summary.errorCount > 0 ? 'muted' : 'success',
  };
}

function formatCountLabel(count: number, singular: string, plural: string) {
  return count === 1 ? singular : plural;
}
