interface HomeRouteReadinessInput {
  hasData: boolean;
  hasError: boolean;
  isLoading: boolean;
  loadedRefreshVersion: number;
  refreshVersion: number;
}

interface CatalogPrefetchPolicyInput {
  effectiveType?: string;
  isHomeReady: boolean;
  saveData: boolean;
}

export function isHomeRouteReadyForPostLoadWork({
  hasData,
  hasError,
  isLoading,
  loadedRefreshVersion,
  refreshVersion,
}: HomeRouteReadinessInput) {
  return (
    hasData
    && !hasError
    && !isLoading
    && loadedRefreshVersion === refreshVersion
  );
}

export function shouldStartCatalogPrefetch({
  effectiveType,
  isHomeReady,
  saveData,
}: CatalogPrefetchPolicyInput) {
  return (
    isHomeReady
    && !saveData
    && effectiveType !== 'slow-2g'
    && effectiveType !== '2g'
  );
}
