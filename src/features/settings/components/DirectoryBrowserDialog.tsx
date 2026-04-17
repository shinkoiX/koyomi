import {motion} from 'motion/react';
import {ChevronLeft, FolderOpen, LoaderCircle, X} from 'lucide-react';

import type {DirectoryBrowseResult} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

interface DirectoryBrowserDialogProps {
  browseResult: DirectoryBrowseResult | null;
  error: string | null;
  isLoading: boolean;
  onChooseCurrentDirectory: () => void;
  onClose: () => void;
  onNavigate: (nextPath: string) => void;
  title: string;
}

export function DirectoryBrowserDialog({
  browseResult,
  error,
  isLoading,
  onChooseCurrentDirectory,
  onClose,
  onNavigate,
  title,
}: DirectoryBrowserDialogProps) {
  return (
    <motion.div
      animate={{opacity: 1}}
      className={themeClasses.dialogBackdropStrong}
      exit={{opacity: 0}}
      initial={{opacity: 0}}
      onClick={onClose}
    >
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className={themeClasses.dialogWidePanel}
        exit={{opacity: 0, scale: 0.95, y: 20}}
        initial={{opacity: 0, scale: 0.95, y: 20}}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h3 className="text-xl font-bold text-fg-primary">{title}</h3>
            <p className="mt-1 text-sm text-fg-secondary">{browseResult ? browseResult.currentPath : './'}</p>
          </div>
          <button
            className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
            onClick={onClose}
            title={messages.common.close}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex max-h-[calc(100vh-10rem)] flex-col">
          <div className="flex items-center gap-3 border-b border-border-subtle p-4">
            <button
              className={themeClasses.controlButtonCompact}
              disabled={!browseResult?.parentPath || isLoading}
              onClick={() => browseResult?.parentPath && onNavigate(browseResult.parentPath)}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
              {messages.common.up}
            </button>
            <button
              className={themeClasses.controlButtonPrimaryCompact}
              disabled={!browseResult || isLoading}
              onClick={onChooseCurrentDirectory}
              type="button"
            >
              <FolderOpen className="h-4 w-4" />
              {messages.settings.shelfForm.useThisFolder}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center text-fg-secondary">
                <LoaderCircle className="h-6 w-6 animate-spin" />
              </div>
            ) : null}

            {!isLoading && error ? <InlineNotice>{error}</InlineNotice> : null}

            {!isLoading && !error && browseResult?.directories.length === 0 ? (
              <InlineNotice tone="muted">{messages.settings.shelfForm.noSubdirectories}</InlineNotice>
            ) : null}

            {!isLoading && !error && browseResult?.directories.length ? (
              <div className="space-y-2">
                {browseResult.directories.map((directory) => (
                  <button
                    key={directory.relativePath}
                    className="flex w-full items-center gap-3 rounded-2xl border border-border-subtle bg-surface-muted px-4 py-3 text-left transition-colors hover:bg-surface"
                    onClick={() => onNavigate(directory.relativePath)}
                    type="button"
                  >
                    <FolderOpen className="h-4 w-4 text-fg-secondary" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-fg-primary" title={directory.name}>{directory.name}</div>
                      <div className="truncate text-xs text-fg-secondary" title={directory.relativePath}>{directory.relativePath}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
