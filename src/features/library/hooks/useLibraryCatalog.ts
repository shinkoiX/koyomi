import {useEffect, useState} from 'react';

import type {LibraryCatalog} from '../models/types';

import {libraryGateway} from '@/services/library/libraryGateway';

export function useLibraryCatalog() {
  const [catalog, setCatalog] = useState<LibraryCatalog | null>(null);

  useEffect(() => {
    let isCancelled = false;

    libraryGateway.getCatalog().then((nextCatalog) => {
      if (!isCancelled) {
        setCatalog(nextCatalog);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  return {
    catalog,
    isLoading: catalog === null,
  };
}
