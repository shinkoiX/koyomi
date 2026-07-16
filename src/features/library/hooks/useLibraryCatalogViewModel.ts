import {useCallback, useState} from 'react';

import {useBookCatalogMutations} from './useBookCatalogMutations';
import {useCatalogRefresh} from './useCatalogRefresh';
import {useShelfCatalogMutations} from './useShelfCatalogMutations';

export function useLibraryCatalogViewModel() {
  const [error, setError] = useState<string | null>(null);
  const {
    invalidateShelfCatalogData,
    notifyCatalogDataChanged,
    refreshCatalogData,
    refreshVersion,
  } = useCatalogRefresh();
  const bookMutations = useBookCatalogMutations({
    invalidateShelfCatalogData,
    notifyCatalogDataChanged,
    refreshCatalogData,
    setError,
  });
  const shelfMutations = useShelfCatalogMutations({
    invalidateShelfCatalogData,
    notifyCatalogDataChanged,
    setError,
  });
  const loadCatalog = useCallback(async () => {
    setError(null);
    refreshCatalogData();
  }, [refreshCatalogData]);

  return {
    ...bookMutations,
    ...shelfMutations,
    error,
    isLoading: false,
    refreshCatalog: loadCatalog,
    refreshVersion,
    retryLoad: loadCatalog,
  };
}
