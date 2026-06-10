import {useEffect} from 'react';

import {motion} from 'motion/react';
import {useSearchParams} from 'react-router-dom';

import type {AuthSession} from '@/features/auth/models/authSession';
import type {
  CreateShelfRequest,
  ScanShelfResult,
  Shelf,
  ShelfBooksByShelfId,
  ShelfCollectionsByShelfId,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {settingsTabs, isSettingsTabId} from '@/features/settings/models/settingsTabs';

import {CreateShelfModal} from '../components/CreateShelfModal';
import {MetadataManagerPanel} from '../components/MetadataManagerPanel';
import {MenuSettingsPanel} from '../components/MenuSettingsPanel';
import {NotificationsPanel} from '../components/NotificationsPanel';
import {PluginSettingsPanel} from '../components/PluginSettingsPanel';
import {ReaderCacheSettingsPanel} from '../components/ReaderCacheSettingsPanel';
import {ReadingSettingsPanel} from '../components/ReadingSettingsPanel';
import {ShelfManagementPanel} from '../components/ShelfManagementPanel';
import {ShelfSettingsModal} from '../components/ShelfSettingsModal';
import {ShelfUploadModal} from '../components/ShelfUploadModal';
import {ThemeSettingsPanel} from '../components/ThemeSettingsPanel';
import {UserSettingsPanel} from '../components/UserSettingsPanel';
import {useNotificationsViewModel} from '../hooks/useNotificationsViewModel';
import {useShelfManagementViewModel} from '../hooks/useShelfManagementViewModel';

interface SettingsViewProps {
  activeScanShelfId: string | null;
  authSession: AuthSession;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isScanningShelves: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onCatalogRefresh: () => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  onSignOut: () => void;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelfCollectionsByShelfId: ShelfCollectionsByShelfId;
  shelfStandaloneBooksByShelfId: ShelfBooksByShelfId;
  shelves: Shelf[];
}

export function SettingsView({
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
  shelfBooksByShelfId,
  shelfCollectionsByShelfId,
  shelfStandaloneBooksByShelfId,
  shelves,
}: SettingsViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  const shouldOpenCreateShelf = searchParams.get('create') === '1';
  const activeTab = isSettingsTabId(tab) ? tab : 'theme';
  const notifications = useNotificationsViewModel();
  const shelfManagement = useShelfManagementViewModel({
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
  });

  useEffect(() => {
    if (!shouldOpenCreateShelf || activeTab !== 'shelves') {
      return;
    }

    shelfManagement.openCreateShelfModal();
    setSearchParams({tab: 'shelves'});
  }, [activeTab, setSearchParams, shelfManagement.openCreateShelfModal, shouldOpenCreateShelf]);

  let content = <ThemeSettingsPanel />;

  if (activeTab === 'user') {
    content = <UserSettingsPanel authSession={authSession} onSignOut={onSignOut} />;
  }

  if (activeTab === 'reading') {
    content = <ReadingSettingsPanel />;
  }

  if (activeTab === 'reader-cache') {
    content = <ReaderCacheSettingsPanel />;
  }

  if (activeTab === 'menu') {
    content = <MenuSettingsPanel />;
  }

  if (activeTab === 'plugins') {
    content = <PluginSettingsPanel onCatalogRefresh={onCatalogRefresh} />;
  }

  if (activeTab === 'metadata') {
    content = <MetadataManagerPanel />;
  }

  if (activeTab === 'notifications') {
    content = <NotificationsPanel viewModel={notifications} />;
  }

  if (activeTab === 'shelves') {
    content = (
      <ShelfManagementPanel
        onCreateShelf={shelfManagement.openCreateShelfModal}
        onOpenSettings={shelfManagement.openShelfSettingsModal}
        onOpenUpload={shelfManagement.openUploadModal}
        onScanShelves={shelfManagement.scanSupportedShelves}
        canScanShelves={shelfManagement.hasSupportedScanShelves}
        hasUnsupportedShelves={shelfManagement.hasUnsupportedScanShelves}
        isScanningShelves={shelfManagement.isScanningShelves}
        scanFeedback={shelfManagement.scanFeedback}
        shelves={shelfManagement.shelfListItems}
      />
    );
  }

  return (
    <>
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className="flex min-h-[60vh] flex-col gap-8 md:flex-row md:gap-16"
        exit={{opacity: 0, scale: 0.98, y: -15}}
        initial={{opacity: 0, scale: 0.98, y: 15}}
        transition={{duration: 0.3, ease: 'easeOut'}}
      >
        <aside className="w-full shrink-0 md:w-64">
          <h1 className="mb-6 px-4 text-2xl font-bold text-fg-primary">{messages.settings.title}</h1>
          <nav className="space-y-1">
            {settingsTabs.map(({id, icon: Icon, label}) => {
              const isActive = id === activeTab;

              return (
                <button
                  key={id}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent-soft text-accent'
                      : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
                  }`}
                  onClick={() => setSearchParams({tab: id})}
                  type="button"
                >
                  <Icon className="h-5 w-5" />
                  {label}
                  {id === 'notifications' && notifications.unreadCount > 0 ? (
                    <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-surface">
                      {notifications.unreadCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0 flex-1 pt-2">{content}</section>
      </motion.div>

      <CreateShelfModal
        bookType={shelfManagement.createShelfFormValues.bookType}
        error={shelfManagement.createShelfError}
        isOpen={shelfManagement.isCreateShelfOpen}
        isSubmitting={shelfManagement.isCreatingShelf}
        name={shelfManagement.createShelfFormValues.name}
        onBookTypeChange={shelfManagement.setCreateShelfBookType}
        onClose={shelfManagement.closeCreateShelfModal}
        onNameChange={shelfManagement.setCreateShelfName}
        onUploadsPathChange={shelfManagement.setCreateShelfUploadsPath}
        onWatchedPathChange={shelfManagement.setCreateShelfWatchedPath}
        onSubmit={shelfManagement.submitCreateShelf}
        uploadsPath={shelfManagement.createShelfFormValues.uploadsPath}
        watchedPath={shelfManagement.createShelfFormValues.watchedPath}
      />

      <ShelfUploadModal
        isOpen={shelfManagement.activeUploadShelf !== null}
        onClose={shelfManagement.closeUploadModal}
        onCatalogRefresh={onCatalogRefresh}
        onNotificationCreated={notifications.loadNotifications}
        shelf={shelfManagement.activeUploadShelf}
      />

      <ShelfSettingsModal
        bookType={shelfManagement.editShelfFormValues.bookType}
        error={shelfManagement.editShelfError}
        isOpen={shelfManagement.activeShelfSettings !== null}
        isDeleting={shelfManagement.isDeletingShelf}
        isSubmitting={shelfManagement.isUpdatingShelf}
        name={shelfManagement.editShelfFormValues.name}
        onClose={shelfManagement.closeShelfSettingsModal}
        onBookTypeChange={shelfManagement.setEditShelfBookType}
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
