import {useEffect, useState} from 'react';

import {libraryGateway} from '@/services/library/libraryGateway';

import {
  buildShelfUploadPathOptions,
  type ShelfUploadPathOption,
} from '../models/shelfUploadPath';

export function useShelfUploadPaths({
  isOpen,
  shelfId,
  shelfUploadsPath,
}: {
  isOpen: boolean;
  shelfId: string | null;
  shelfUploadsPath: string | null;
}) {
  const [selectedUploadPath, setSelectedUploadPath] = useState('');
  const [uploadPathOptions, setUploadPathOptions] = useState<ShelfUploadPathOption[]>([]);
  const [isLoadingUploadCollections, setIsLoadingUploadCollections] = useState(false);

  useEffect(() => {
    if (!isOpen || !shelfId || !shelfUploadsPath) {
      setSelectedUploadPath('');
      setUploadPathOptions([]);
      setIsLoadingUploadCollections(false);
      return;
    }

    let isCurrentRequest = true;

    setSelectedUploadPath('');
    setIsLoadingUploadCollections(true);
    void Promise.allSettled([
      libraryGateway.getShelfCatalogPage(shelfId, {limit: 1, offset: 0}),
      libraryGateway.browseDirectories(shelfUploadsPath),
    ])
      .then(([catalogResult, directoryResult]) => {
        if (!isCurrentRequest) {
          return;
        }

        const collections = catalogResult.status === 'fulfilled'
          ? catalogResult.value.collections.filter((collection) => collection.sourceType === 'upload')
          : [];
        const directories = directoryResult.status === 'fulfilled'
          ? directoryResult.value.directories
          : [];

        setUploadPathOptions(buildShelfUploadPathOptions(collections, directories));
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsLoadingUploadCollections(false);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [isOpen, shelfId, shelfUploadsPath]);

  return {
    isLoadingUploadCollections,
    selectedUploadPath,
    setSelectedUploadPath,
    uploadPathOptions,
  };
}
