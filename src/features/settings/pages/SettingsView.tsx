import {useEffect} from 'react';

import {motion} from 'motion/react';
import {useSearchParams} from 'react-router-dom';

import type {CreateShelfRequest, Shelf, ShelfBooksByShelfId} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {settingsTabs, isSettingsTabId} from '@/features/settings/models/settingsTabs';

import {CreateShelfModal} from '../components/CreateShelfModal';
import {ReadingSettingsPanel} from '../components/ReadingSettingsPanel';
import {ShelfManagementPanel} from '../components/ShelfManagementPanel';
import {ShelfSettingsModal} from '../components/ShelfSettingsModal';
import {ShelfUploadModal} from '../components/ShelfUploadModal';
import {ThemeSettingsPanel} from '../components/ThemeSettingsPanel';
import {UserSettingsPanel} from '../components/UserSettingsPanel';
import {useShelfManagementViewModel} from '../hooks/useShelfManagementViewModel';

interface SettingsViewProps {
  isCreatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelves: Shelf[];
}

export function SettingsView({
  isCreatingShelf,
  onCreateShelf,
  shelfBooksByShelfId,
  shelves,
}: SettingsViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  const shouldOpenCreateShelf = searchParams.get('create') === '1';
  const activeTab = isSettingsTabId(tab) ? tab : 'theme';
  const shelfManagement = useShelfManagementViewModel({
    shelves,
    shelfBooksByShelfId,
    isCreatingShelf,
    onCreateShelf,
  });

  useEffect(() => {
    if (!shouldOpenCreateShelf || activeTab !== 'shelves') {
      return;
    }

    shelfManagement.openCreateShelfModal();
    setSearchParams({tab: 'shelves'});
  }, [activeTab, setSearchParams, shelfManagement, shouldOpenCreateShelf]);

  let content = <ThemeSettingsPanel />;

  if (activeTab === 'user') {
    content = <UserSettingsPanel />;
  }

  if (activeTab === 'reading') {
    content = <ReadingSettingsPanel />;
  }

  if (activeTab === 'shelves') {
    content = (
      <ShelfManagementPanel
        onCreateShelf={shelfManagement.openCreateShelfModal}
        onOpenSettings={shelfManagement.openShelfSettingsModal}
        onOpenUpload={shelfManagement.openUploadModal}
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
        onStoragePathChange={shelfManagement.setCreateShelfStoragePath}
        onSubmit={shelfManagement.submitCreateShelf}
        storagePath={shelfManagement.createShelfFormValues.storagePath}
      />

      <ShelfUploadModal
        isOpen={shelfManagement.activeUploadShelf !== null}
        onClose={shelfManagement.closeUploadModal}
        shelf={shelfManagement.activeUploadShelf}
      />

      <ShelfSettingsModal
        isOpen={shelfManagement.activeShelfSettings !== null}
        onClose={shelfManagement.closeShelfSettingsModal}
        shelf={shelfManagement.activeShelfSettings}
      />
    </>
  );
}
