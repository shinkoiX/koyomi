import type {NotificationsViewModel} from '@/features/settings/hooks/useNotificationsViewModel';
import type {ShelfManagementViewModel} from '@/features/settings/hooks/useShelfManagementViewModel';

import {CreateShelfModal} from './CreateShelfModal';
import {ShelfSettingsModal} from './ShelfSettingsModal';
import {ShelfUploadModal} from './ShelfUploadModal';

export function ShelfManagementDialogs({
  notifications,
  onCatalogRefresh,
  shelfManagement,
}: {
  notifications: NotificationsViewModel;
  onCatalogRefresh: () => Promise<void>;
  shelfManagement: ShelfManagementViewModel;
}) {
  return (
    <>
      <CreateShelfModal
        bookType={shelfManagement.createShelfFormValues.bookType}
        error={shelfManagement.createShelfError}
        isOpen={shelfManagement.isCreateShelfOpen}
        isSubmitting={shelfManagement.isCreatingShelf}
        name={shelfManagement.createShelfFormValues.name}
        onBookTypeChange={shelfManagement.setCreateShelfBookType}
        onClose={shelfManagement.closeCreateShelfModal}
        onNameChange={shelfManagement.setCreateShelfName}
        onSubmit={shelfManagement.submitCreateShelf}
        onUploadsPathChange={shelfManagement.setCreateShelfUploadsPath}
        onWatchedPathChange={shelfManagement.setCreateShelfWatchedPath}
        uploadsPath={shelfManagement.createShelfFormValues.uploadsPath}
        watchedPath={shelfManagement.createShelfFormValues.watchedPath}
      />
      <ShelfUploadModal
        isOpen={shelfManagement.activeUploadShelf !== null}
        onCatalogRefresh={onCatalogRefresh}
        onClose={shelfManagement.closeUploadModal}
        onNotificationCreated={notifications.loadNotifications}
        shelf={shelfManagement.activeUploadShelf}
      />
      <ShelfSettingsModal
        bookType={shelfManagement.editShelfFormValues.bookType}
        error={shelfManagement.editShelfError}
        isDeleting={shelfManagement.isDeletingShelf}
        isOpen={shelfManagement.activeShelfSettings !== null}
        isSubmitting={shelfManagement.isUpdatingShelf}
        name={shelfManagement.editShelfFormValues.name}
        onBookTypeChange={shelfManagement.setEditShelfBookType}
        onClose={shelfManagement.closeShelfSettingsModal}
        onDelete={shelfManagement.deleteActiveShelf}
        onNameChange={shelfManagement.setEditShelfName}
        onSubmit={shelfManagement.submitShelfSettings}
        onUploadsPathChange={shelfManagement.setEditShelfUploadsPath}
        onWatchedPathChange={shelfManagement.setEditShelfWatchedPath}
        shelf={shelfManagement.activeShelfSettings}
        uploadsPath={shelfManagement.editShelfFormValues.uploadsPath}
        watchedPath={shelfManagement.editShelfFormValues.watchedPath}
      />
    </>
  );
}
