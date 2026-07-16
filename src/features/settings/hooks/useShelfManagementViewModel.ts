import {useCallback, useState} from 'react';

import type {
  CreateShelfRequest,
  ScanShelfResult,
  SettingsShelfCard,
  UpdateShelfRequest,
} from '@/features/library/models/types';

import {useCreateShelfForm} from './useCreateShelfForm';
import {useEditShelfForm} from './useEditShelfForm';
import {useShelfScanActions} from './useShelfScanActions';

interface UseShelfManagementViewModelOptions {
  activeScanShelfId: string | null;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isScanningShelves: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
  shelves: SettingsShelfCard[];
}

export function useShelfManagementViewModel(options: UseShelfManagementViewModelOptions) {
  const [activeUploadShelfId, setActiveUploadShelfId] = useState<string | null>(null);
  const activeUploadShelf =
    options.shelves.find((shelf) => shelf.id === activeUploadShelfId) ?? null;
  const createForm = useCreateShelfForm(options.onCreateShelf);
  const editForm = useEditShelfForm({
    onDeleteShelf: options.onDeleteShelf,
    onUpdateShelf: options.onUpdateShelf,
    shelves: options.shelves,
  });
  const scans = useShelfScanActions({
    activeUploadShelf,
    isScanningShelves: options.isScanningShelves,
    onScanShelf: options.onScanShelf,
    onScanShelves: options.onScanShelves,
    shelves: options.shelves,
  });
  const closeUploadModal = useCallback(() => {
    setActiveUploadShelfId(null);
    scans.clearUploadScanFeedback();
  }, [scans]);

  return {
    activeShelfSettings: editForm.activeShelf,
    activeUploadShelf,
    activeUploadShelfCanScan: scans.activeUploadShelfCanScan,
    closeCreateShelfModal: createForm.close,
    closeShelfSettingsModal: editForm.close,
    closeUploadModal,
    createShelfError: createForm.error,
    createShelfFormValues: createForm.formValues,
    deleteActiveShelf: editForm.deleteActiveShelf,
    editShelfError: editForm.error,
    editShelfFormValues: editForm.formValues,
    hasSupportedScanShelves: scans.hasSupportedScanShelves,
    hasUnsupportedScanShelves: scans.hasUnsupportedScanShelves,
    isActiveUploadShelfScanning:
      options.isScanningShelves && options.activeScanShelfId === activeUploadShelfId,
    isCreateShelfOpen: createForm.isOpen,
    isCreatingShelf: options.isCreatingShelf,
    isDeletingShelf: options.isDeletingShelf,
    isScanningShelves: options.isScanningShelves,
    isUpdatingShelf: options.isUpdatingShelf,
    openCreateShelfModal: createForm.open,
    openShelfSettingsModal: editForm.open,
    openUploadModal: (shelfId: string) => {
      setActiveUploadShelfId(shelfId);
      scans.clearUploadScanFeedback();
    },
    scanActiveUploadShelf: scans.scanActiveUploadShelf,
    scanFeedback: scans.scanFeedback,
    scanSupportedShelves: scans.scanSupportedShelves,
    setCreateShelfBookType: createForm.setBookType,
    setCreateShelfName: createForm.setName,
    setCreateShelfUploadsPath: createForm.setUploadsPath,
    setCreateShelfWatchedPath: createForm.setWatchedPath,
    setEditShelfBookType: editForm.setBookType,
    setEditShelfName: editForm.setName,
    setEditShelfUploadsPath: editForm.setUploadsPath,
    setEditShelfWatchedPath: editForm.setWatchedPath,
    shelfListItems: options.shelves,
    submitCreateShelf: createForm.submit,
    submitShelfSettings: editForm.submit,
    uploadScanFeedback: scans.uploadScanFeedback,
  };
}

export type ShelfManagementViewModel = ReturnType<typeof useShelfManagementViewModel>;
