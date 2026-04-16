import {useCallback, useEffect, useState} from 'react';

import type {DirectoryBrowseResult} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export type DirectoryBrowseField = 'watchedPath' | 'uploadsPath';

interface UseDirectoryBrowserOptions {
  uploadsPath: string;
  watchedPath: string;
  onUploadsPathChange: (uploadsPath: string) => void;
  onWatchedPathChange: (watchedPath: string) => void;
}

export function useDirectoryBrowser({
  uploadsPath,
  watchedPath,
  onUploadsPathChange,
  onWatchedPathChange,
}: UseDirectoryBrowserOptions) {
  const [browseField, setBrowseField] = useState<DirectoryBrowseField | null>(null);
  const [browseRequestPath, setBrowseRequestPath] = useState('');
  const [directoryBrowseResult, setDirectoryBrowseResult] = useState<DirectoryBrowseResult | null>(null);
  const [directoryBrowseError, setDirectoryBrowseError] = useState<string | null>(null);
  const [isDirectoryBrowseLoading, setIsDirectoryBrowseLoading] = useState(false);

  useEffect(() => {
    if (!browseField) {
      return;
    }

    let isCancelled = false;

    setDirectoryBrowseError(null);
    setIsDirectoryBrowseLoading(true);

    void libraryGateway
      .browseDirectories(browseRequestPath)
      .then((result) => {
        if (isCancelled) {
          return;
        }

        setDirectoryBrowseResult(result);
      })
      .catch((error: unknown) => {
        if (isCancelled) {
          return;
        }

        setDirectoryBrowseError(
          error instanceof Error ? error.message : messages.settings.shelfForm.directoryBrowseFailed,
        );
        setDirectoryBrowseResult(null);
      })
      .finally(() => {
        if (isCancelled) {
          return;
        }

        setIsDirectoryBrowseLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [browseField, browseRequestPath]);

  const openDirectoryBrowser = useCallback((field: DirectoryBrowseField) => {
    setBrowseField(field);
    setBrowseRequestPath(field === 'watchedPath' ? watchedPath : uploadsPath);
    setDirectoryBrowseResult(null);
    setDirectoryBrowseError(null);
  }, [uploadsPath, watchedPath]);

  const closeDirectoryBrowser = useCallback(() => {
    setBrowseField(null);
    setBrowseRequestPath('');
    setDirectoryBrowseResult(null);
    setDirectoryBrowseError(null);
  }, []);

  const applyBrowsedPath = useCallback(() => {
    if (!browseField || !directoryBrowseResult) {
      return;
    }

    if (browseField === 'watchedPath') {
      onWatchedPathChange(directoryBrowseResult.currentPath);
    } else {
      onUploadsPathChange(directoryBrowseResult.currentPath);
    }

    closeDirectoryBrowser();
  }, [browseField, closeDirectoryBrowser, directoryBrowseResult, onUploadsPathChange, onWatchedPathChange]);

  return {
    applyBrowsedPath,
    browseField,
    browseRequestPath,
    closeDirectoryBrowser,
    directoryBrowseError,
    directoryBrowseResult,
    isDirectoryBrowseLoading,
    openDirectoryBrowser,
    setBrowseRequestPath,
  };
}
