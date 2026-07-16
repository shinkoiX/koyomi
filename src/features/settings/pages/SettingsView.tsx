import {useEffect} from 'react';

import {motion} from 'motion/react';
import {useSearchParams} from 'react-router-dom';

import type {AuthSession} from '@/features/auth/models/authSession';
import type {
  CreateShelfRequest,
  ScanShelfResult,
  SettingsShelfCard,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {isSettingsTabId} from '@/features/settings/models/settingsTabs';

import {SettingsSidebar} from '../components/SettingsSidebar';
import {SettingsTabContent} from '../components/SettingsTabContent';
import {ShelfManagementDialogs} from '../components/ShelfManagementDialogs';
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
  shelves: SettingsShelfCard[];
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
  const {openCreateShelfModal} = shelfManagement;

  useEffect(() => {
    if (!shouldOpenCreateShelf || activeTab !== 'shelves') {
      return;
    }

    openCreateShelfModal();
    setSearchParams({tab: 'shelves'});
  }, [activeTab, openCreateShelfModal, setSearchParams, shouldOpenCreateShelf]);

  return (
    <>
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className="flex min-h-[60vh] flex-col gap-8 md:flex-row md:gap-16"
        exit={{opacity: 0, scale: 0.98, y: -15}}
        initial={{opacity: 0, scale: 0.98, y: 15}}
        transition={{duration: 0.3, ease: 'easeOut'}}
      >
        <SettingsSidebar
          activeTab={activeTab}
          onSelectTab={(tabId) => setSearchParams({tab: tabId})}
          unreadCount={notifications.unreadCount}
        />
        <section className="min-w-0 flex-1 pt-2">
          <SettingsTabContent
            activeTab={activeTab}
            authSession={authSession}
            notifications={notifications}
            onCatalogRefresh={onCatalogRefresh}
            onSignOut={onSignOut}
            shelfManagement={shelfManagement}
            shelves={shelves}
          />
        </section>
      </motion.div>

      <ShelfManagementDialogs
        notifications={notifications}
        onCatalogRefresh={onCatalogRefresh}
        shelfManagement={shelfManagement}
      />
    </>
  );
}
