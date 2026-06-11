import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import type {SettingsRouteProps} from '@/app/router/routeTypes';
import {useSettingsShelvesRouteData} from '@/app/router/useCatalogRouteData';
import {SettingsView} from '@/features/settings/pages/SettingsView';

export default function SettingsRoute({
  activeScanShelfId,
  authSession,
  isCreatingShelf,
  isDeletingShelf,
  isScanningShelves,
  isUpdatingShelf,
  onCreateShelf,
  onCatalogRefresh,
  onDeleteShelf,
  onScanShelf,
  onScanShelves,
  onSignOut,
  onUpdateShelf,
  refreshVersion,
}: SettingsRouteProps) {
  const settingsShelves = useSettingsShelvesRouteData(refreshVersion);

  if (settingsShelves.error && !settingsShelves.data) {
    return <ErrorPanel message={settingsShelves.error} onRetry={() => void settingsShelves.retry()} />;
  }
  if (settingsShelves.isLoading || !settingsShelves.data) {
    return <LoadingPanel />;
  }

  return (
    <SettingsView
      activeScanShelfId={activeScanShelfId}
      authSession={authSession}
      isCreatingShelf={isCreatingShelf}
      isDeletingShelf={isDeletingShelf}
      isScanningShelves={isScanningShelves}
      isUpdatingShelf={isUpdatingShelf}
      onCreateShelf={onCreateShelf}
      onDeleteShelf={onDeleteShelf}
      onCatalogRefresh={onCatalogRefresh}
      onScanShelf={onScanShelf}
      onScanShelves={onScanShelves}
      onSignOut={onSignOut}
      onUpdateShelf={onUpdateShelf}
      shelves={settingsShelves.data}
    />
  );
}
