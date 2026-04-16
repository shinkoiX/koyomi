import {useMemo, useState, type ComponentType, type ReactNode} from 'react';

import {
  BookOpen,
  ChevronDown,
  FileUp,
  FolderUp,
  Library,
  Palette,
  Plus,
  RefreshCw,
  Settings,
  Upload,
  X,
  User,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useSearchParams} from 'react-router-dom';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

type SettingsTabId = 'theme' | 'user' | 'reading' | 'shelves';

interface SettingsTab {
  id: SettingsTabId;
  label: string;
  icon: ComponentType<{className?: string}>;
}

const settingsTabs: SettingsTab[] = [
  {id: 'theme', label: messages.settings.theme, icon: Palette},
  {id: 'user', label: messages.settings.user, icon: User},
  {id: 'reading', label: messages.settings.reading, icon: BookOpen},
  {id: 'shelves', label: messages.settings.shelves, icon: Library},
];

const shelfBookTypeOptions = ['Novel', 'Manga', 'Comic'] as const;

export function SettingsView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  const activeTab = isSettingsTabId(tab) ? tab : 'theme';
  const [activeUploadShelf, setActiveUploadShelf] = useState<string | null>(null);
  const [activeShelfSettings, setActiveShelfSettings] = useState<string | null>(null);
  const [isCreateShelfOpen, setIsCreateShelfOpen] = useState(false);
  const [isBookTypeDropdownOpen, setIsBookTypeDropdownOpen] = useState(false);
  const [selectedBookType, setSelectedBookType] = useState('Novel');
  const [isCreateBookTypeDropdownOpen, setIsCreateBookTypeDropdownOpen] = useState(false);
  const [newShelfName, setNewShelfName] = useState('');
  const [newShelfStoragePath, setNewShelfStoragePath] = useState('/media/books');
  const [newShelfBookType, setNewShelfBookType] = useState('Novel');

  const content = useMemo(() => {
    switch (activeTab) {
      case 'theme':
        return <ThemeSettingsPanel />;
      case 'user':
        return <UserSettingsPanel />;
      case 'reading':
        return <ReadingSettingsPanel />;
      case 'shelves':
        return (
          <ShelfManagementPanel
            onCreateShelf={() => {
              setIsCreateShelfOpen(true);
              setIsCreateBookTypeDropdownOpen(false);
            }}
            onOpenSettings={(shelfName) => {
              setActiveShelfSettings(shelfName);
              setIsBookTypeDropdownOpen(false);
            }}
            onOpenUpload={(shelfName) => setActiveUploadShelf(shelfName)}
          />
        );
      default:
        return <ThemeSettingsPanel />;
    }
  }, [activeTab]);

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

      <AnimatePresence>
        {isCreateShelfOpen && (
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={() => {
              setIsCreateShelfOpen(false);
              setIsCreateBookTypeDropdownOpen(false);
            }}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-surface p-8 shadow-2xl"
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-fg-primary">Create New Shelf</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={() => {
                    setIsCreateShelfOpen(false);
                    setIsCreateBookTypeDropdownOpen(false);
                  }}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">Shelf Name</label>
                  <input
                    className="w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                    onChange={(event) => setNewShelfName(event.target.value)}
                    placeholder="Enter a shelf name"
                    type="text"
                    value={newShelfName}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">Book Type</label>
                  <div className="relative">
                    <button
                      className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-accent focus:bg-surface"
                      onClick={() => setIsCreateBookTypeDropdownOpen((current) => !current)}
                      type="button"
                    >
                      <span className="text-fg-secondary">{newShelfBookType}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-fg-tertiary transition-transform ${
                          isCreateBookTypeDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence>
                      {isCreateBookTypeDropdownOpen && (
                        <motion.div
                          animate={{opacity: 1, y: 0}}
                          className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-lg"
                          exit={{opacity: 0, y: -10}}
                          initial={{opacity: 0, y: -10}}
                        >
                          {shelfBookTypeOptions.map((type) => (
                            <button
                              key={type}
                              className="w-full px-4 py-3 text-left text-sm text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
                              onClick={() => {
                                setNewShelfBookType(type);
                                setIsCreateBookTypeDropdownOpen(false);
                              }}
                              type="button"
                            >
                              {type}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">Storage Path</label>
                  <div className="flex gap-2">
                    <input
                      className="flex-1 rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                      onChange={(event) => setNewShelfStoragePath(event.target.value)}
                      type="text"
                      value={newShelfStoragePath}
                    />
                    <button
                      className="rounded-xl bg-surface-muted px-5 py-3 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface"
                      type="button"
                    >
                      Browse
                    </button>
                  </div>
                </div>

                <div className="space-y-6 border-t border-border-subtle pt-4">
                  <SettingsToggleRow
                    enabled
                    description="Automatically fetch metadata after the shelf starts receiving books."
                    title="Enable Scraping"
                  />
                  <SettingsToggleRow
                    description="Allow metadata changes to be written back when supported by the source."
                    title="Metadata Write-back"
                  />
                </div>
              </div>

              <div className="mt-10 flex justify-end gap-3">
                <button
                  className="rounded-full px-6 py-2.5 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted"
                  onClick={() => {
                    setIsCreateShelfOpen(false);
                    setIsCreateBookTypeDropdownOpen(false);
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-full bg-fg-primary px-6 py-2.5 text-sm font-medium text-surface shadow-md transition-colors hover:bg-accent"
                  onClick={() => {
                    setIsCreateShelfOpen(false);
                    setIsCreateBookTypeDropdownOpen(false);
                  }}
                  type="button"
                >
                  Create Shelf
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeUploadShelf && (
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={() => setActiveUploadShelf(null)}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className="w-full max-w-3xl overflow-hidden rounded-3xl bg-surface shadow-2xl"
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border-subtle p-6">
                <h3 className="text-xl font-bold text-fg-primary">Upload to {activeUploadShelf}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={() => setActiveUploadShelf(null)}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex h-[400px] flex-col md:flex-row">
                <UploadChoicePanel
                  description="Drag & drop files here or click to browse local files."
                  icon={FileUp}
                  title="Upload Books"
                  withBorder
                />
                <UploadChoicePanel
                  description="Drag & drop folders here or click to browse local directories."
                  icon={FolderUp}
                  title="Upload Collection"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeShelfSettings && (
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={() => {
              setActiveShelfSettings(null);
              setIsBookTypeDropdownOpen(false);
            }}
          >
            <motion.div
              animate={{opacity: 1, scale: 1, y: 0}}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-surface p-8 shadow-2xl"
              exit={{opacity: 0, scale: 0.95, y: 20}}
              initial={{opacity: 0, scale: 0.95, y: 20}}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-fg-primary">{activeShelfSettings}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                  onClick={() => {
                    setActiveShelfSettings(null);
                    setIsBookTypeDropdownOpen(false);
                  }}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">Shelf Name</label>
                  <input
                    className="w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                    defaultValue={activeShelfSettings}
                    type="text"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">Book Type</label>
                  <div className="relative">
                    <button
                      className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-accent focus:bg-surface"
                      onClick={() => setIsBookTypeDropdownOpen((current) => !current)}
                      type="button"
                    >
                      <span className="text-fg-secondary">{selectedBookType}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-fg-tertiary transition-transform ${
                          isBookTypeDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence>
                      {isBookTypeDropdownOpen && (
                        <motion.div
                          animate={{opacity: 1, y: 0}}
                          className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-lg"
                          exit={{opacity: 0, y: -10}}
                          initial={{opacity: 0, y: -10}}
                        >
                          {shelfBookTypeOptions.map((type) => (
                            <button
                              key={type}
                              className="w-full px-4 py-3 text-left text-sm text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
                              onClick={() => {
                                setSelectedBookType(type);
                                setIsBookTypeDropdownOpen(false);
                              }}
                              type="button"
                            >
                              {type}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-fg-secondary">Storage Path</label>
                  <div className="flex gap-2">
                    <input
                      className="flex-1 rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                      defaultValue="/media/books"
                      type="text"
                    />
                    <button
                      className="rounded-xl bg-surface-muted px-5 py-3 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface"
                      type="button"
                    >
                      Browse
                    </button>
                  </div>
                </div>

                <div className="space-y-6 border-t border-border-subtle pt-4">
                  <SettingsToggleRow
                    enabled
                    description="Automatically fetch metadata from internet."
                    title="Enable Scraping"
                  />
                  <SettingsToggleRow
                    description="Save scraped metadata into local files."
                    title="Metadata Write-back"
                  />
                </div>
              </div>

              <div className="mt-10 flex justify-end gap-3">
                <button
                  className="rounded-full px-6 py-2.5 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted"
                  onClick={() => {
                    setActiveShelfSettings(null);
                    setIsBookTypeDropdownOpen(false);
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-full bg-fg-primary px-6 py-2.5 text-sm font-medium text-surface shadow-md transition-colors hover:bg-accent"
                  onClick={() => {
                    setActiveShelfSettings(null);
                    setIsBookTypeDropdownOpen(false);
                  }}
                  type="button"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ThemeSettingsPanel() {
  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.themeTitle}</SectionTitle>

      <div className="space-y-4">
        <SectionLabel>{messages.settings.appearance}</SectionLabel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {messages.settings.themeOptions.map((option, index) => (
            <button
              key={option}
              className={`rounded-xl border-2 p-4 text-sm font-medium transition-all ${
                index === 0
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border-subtle text-fg-secondary hover:border-fg-tertiary'
              }`}
              type="button"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function UserSettingsPanel() {
  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.userTitle}</SectionTitle>

      <div className="mb-8 flex items-center gap-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-muted text-fg-tertiary">
          <User className="h-8 w-8" />
        </div>
        <button
          className={`rounded-full border border-border-subtle px-5 py-2 text-sm font-medium ${themeClasses.textSecondary} hover:bg-surface-muted`}
          type="button"
        >
          Change Avatar
        </button>
      </div>

      <div className="space-y-6">
        <FormField defaultValue="Reader" label={messages.settings.displayName} type="text" />
        <FormField defaultValue="reader@example.com" label={messages.settings.email} type="email" />
      </div>
    </div>
  );
}

function ReadingSettingsPanel() {
  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.readingTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.readingDescription}</p>

      <div className="space-y-8">
        <div>
          <SectionLabel>{messages.settings.fontSize}</SectionLabel>
          <input
            className="mt-4 w-full accent-accent"
            defaultValue="18"
            max="24"
            min="12"
            type="range"
          />
        </div>

        <div>
          <SectionLabel>{messages.settings.defaultTheme}</SectionLabel>
          <div className="mt-4 flex gap-4">
            <div className="h-12 w-12 cursor-pointer rounded-full border border-border-subtle bg-surface-reader ring-2 ring-accent ring-offset-2" />
            <div className="h-12 w-12 cursor-pointer rounded-full border border-border-subtle bg-surface-reader-warm" />
            <div className="h-12 w-12 cursor-pointer rounded-full border border-slate-700 bg-surface-reader-dark" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ShelfManagementPanel({
  onCreateShelf,
  onOpenUpload,
  onOpenSettings,
}: {
  onCreateShelf: () => void;
  onOpenUpload: (shelfName: string) => void;
  onOpenSettings: (shelfName: string) => void;
}) {
  return (
    <div className="space-y-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <SectionTitle>{messages.settings.shelvesTitle}</SectionTitle>
        <div className="flex gap-2">
          <IconActionButton icon={RefreshCw} label="Scan files" />
          <IconActionButton icon={Plus} label="Add shelf" onClick={onCreateShelf} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {messages.settings.shelfCards.map((shelf) => (
          <div key={shelf.name} className="group flex cursor-pointer flex-col items-center">
            <div className="relative mb-4 aspect-[3/2] w-full overflow-hidden rounded-2xl bg-surface-muted shadow-sm transition-all group-hover:shadow-md">
              <div className="absolute inset-0 bg-[linear-gradient(135deg,#fff7fb_0%,#f5f5f5_100%)]" />
              <div className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/25" />
              <h4 className="absolute inset-0 flex items-center justify-center px-4 text-center text-2xl font-bold tracking-wide text-white drop-shadow-md">
                {shelf.name}
              </h4>
              <div className="absolute right-3 top-3 z-20 flex gap-2 opacity-100 transition-all md:invisible md:opacity-0 md:group-hover:visible md:group-hover:opacity-100">
                <IconOverlayButton
                  icon={Upload}
                  label="Upload"
                  onClick={() => onOpenUpload(shelf.name)}
                />
                <IconOverlayButton
                  icon={Settings}
                  label="Settings"
                  onClick={() => onOpenSettings(shelf.name)}
                />
              </div>
            </div>

            <div className="w-full text-center">
              <h5 className="text-base font-medium text-fg-primary">{shelf.name}</h5>
              <p className={`mt-0.5 text-sm ${themeClasses.textSecondary}`}>{shelf.type}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionTitle({children}: {children: ReactNode}) {
  return <h2 className="mb-2 text-2xl font-normal text-fg-primary">{children}</h2>;
}

function SectionLabel({children}: {children: ReactNode}) {
  return <label className="block text-sm font-medium text-fg-secondary">{children}</label>;
}

function FormField({
  label,
  defaultValue,
  type,
}: {
  label: string;
  defaultValue: string;
  type: 'text' | 'email';
}) {
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <input
        className="mt-2 w-full border-b border-fg-tertiary/30 bg-transparent px-1 py-3 text-base text-fg-primary outline-none transition-colors focus:border-accent"
        defaultValue={defaultValue}
        type={type}
      />
    </div>
  );
}

function IconActionButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{className?: string}>;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

function IconOverlayButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{className?: string}>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="rounded-full bg-black/40 p-2 text-white backdrop-blur-md transition-colors hover:bg-black/60"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      title={label}
      type="button"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function UploadChoicePanel({
  icon: Icon,
  title,
  description,
  withBorder = false,
}: {
  icon: ComponentType<{className?: string}>;
  title: string;
  description: string;
  withBorder?: boolean;
}) {
  return (
    <div
      className={`group relative flex flex-1 cursor-pointer flex-col items-center justify-center overflow-hidden bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted ${
        withBorder ? 'border-b border-border-subtle md:border-b-0 md:border-r' : ''
      }`}
    >
      <div className="relative z-10 flex pointer-events-none flex-col items-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface">
          <Icon className="h-7 w-7" />
        </div>
        <h4 className="mb-2 text-lg font-bold text-fg-primary">{title}</h4>
        <p className={`max-w-[200px] text-center text-sm ${themeClasses.textSecondary}`}>{description}</p>
      </div>
    </div>
  );
}

function SettingsToggleRow({
  title,
  description,
  enabled = false,
}: {
  title: string;
  description: string;
  enabled?: boolean;
}) {
  return (
    <div className="group flex cursor-pointer items-center justify-between">
      <div>
        <p className="text-sm font-medium text-fg-primary">{title}</p>
        <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>{description}</p>
      </div>
      <div className={`relative h-6 w-12 rounded-full shadow-inner transition-colors ${enabled ? 'bg-accent' : 'bg-surface-muted'}`}>
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${
            enabled ? 'right-1' : 'left-1'
          }`}
        />
      </div>
    </div>
  );
}

function isSettingsTabId(value: string | null): value is SettingsTabId {
  return value === 'theme' || value === 'user' || value === 'reading' || value === 'shelves';
}
