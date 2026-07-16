import type {AuthSession} from '@/features/auth/models/authSession';
import type {SettingsShelfCard} from '@/features/library/models/types';
import type {NotificationsViewModel} from '@/features/settings/hooks/useNotificationsViewModel';
import type {ShelfManagementViewModel} from '@/features/settings/hooks/useShelfManagementViewModel';
import type {SettingsTabId} from '@/features/settings/models/settingsTabs';

import {MetadataManagerPanel} from './MetadataManagerPanel';
import {MenuSettingsPanel} from './MenuSettingsPanel';
import {NotificationsPanel} from './NotificationsPanel';
import {PluginSettingsPanel} from './PluginSettingsPanel';
import {ReaderCacheSettingsPanel} from './ReaderCacheSettingsPanel';
import {ReadingSettingsPanel} from './ReadingSettingsPanel';
import {ShelfManagementPanel} from './ShelfManagementPanel';
import {ThemeSettingsPanel} from './ThemeSettingsPanel';
import {UserSettingsPanel} from './UserSettingsPanel';

export function SettingsTabContent({
  activeTab,
  authSession,
  notifications,
  onCatalogRefresh,
  onSignOut,
  shelfManagement,
  shelves,
}: {
  activeTab: SettingsTabId;
  authSession: AuthSession;
  notifications: NotificationsViewModel;
  onCatalogRefresh: () => Promise<void>;
  onSignOut: () => void;
  shelfManagement: ShelfManagementViewModel;
  shelves: SettingsShelfCard[];
}) {
  if (activeTab === 'user') {
    return <UserSettingsPanel authSession={authSession} onSignOut={onSignOut} />;
  }

  if (activeTab === 'reading') {
    return <ReadingSettingsPanel shelves={shelves} />;
  }

  if (activeTab === 'reader-cache') {
    return <ReaderCacheSettingsPanel />;
  }

  if (activeTab === 'menu') {
    return <MenuSettingsPanel />;
  }

  if (activeTab === 'plugins') {
    return <PluginSettingsPanel onCatalogRefresh={onCatalogRefresh} />;
  }

  if (activeTab === 'metadata') {
    return <MetadataManagerPanel />;
  }

  if (activeTab === 'notifications') {
    return <NotificationsPanel viewModel={notifications} />;
  }

  if (activeTab === 'shelves') {
    return (
      <ShelfManagementPanel
        canScanShelves={shelfManagement.hasSupportedScanShelves}
        hasUnsupportedShelves={shelfManagement.hasUnsupportedScanShelves}
        isScanningShelves={shelfManagement.isScanningShelves}
        onCreateShelf={shelfManagement.openCreateShelfModal}
        onOpenSettings={shelfManagement.openShelfSettingsModal}
        onOpenUpload={shelfManagement.openUploadModal}
        onScanShelves={shelfManagement.scanSupportedShelves}
        scanFeedback={shelfManagement.scanFeedback}
        shelves={shelfManagement.shelfListItems}
      />
    );
  }

  return <ThemeSettingsPanel />;
}
