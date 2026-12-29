import {type CSSProperties} from 'react';

import {Bot, Copy, ExternalLink, Languages, type LucideIcon} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {createPortal} from 'react-dom';

import {messages} from '@/i18n';

import {ReaderToast} from './ReaderToast';
import {ReaderTranslationDialog} from './ReaderTranslationDialog';
import type {useMangaImageContextMenu} from './useMangaImageContextMenu';
import {useReaderPortalContainer} from './useReaderPortalContainer';

interface MangaImageContextMenuProps {
  viewModel: ReturnType<typeof useMangaImageContextMenu>;
}

export function MangaImageContextMenu({viewModel}: MangaImageContextMenuProps) {
  const portalContainer = useReaderPortalContainer();
  const actionCount = 2
    + Number(viewModel.isChatGptEnabled)
    + Number(viewModel.isTranslateEnabled);

  return createPortal(
    <>
      <AnimatePresence>
        {viewModel.menuTarget ? (
          <motion.div
            key="manga-image-menu"
            animate={{opacity: 1}}
            className="fixed inset-0 z-[200] flex select-none items-end bg-overlay/30"
            data-manga-image-menu="true"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={viewModel.closeMenu}
            onContextMenu={(event) => event.preventDefault()}
            transition={{duration: 0.16}}
          >
            <motion.div
              animate={{y: 0}}
              aria-label={messages.reader.mangaImageMenu.actions}
              className="manga-image-menu-sheet w-full rounded-t-3xl border-t border-border-subtle bg-surface px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 shadow-2xl md:mb-4 md:rounded-3xl md:border"
              data-manga-image-menu="true"
              exit={{y: '100%'}}
              initial={{y: '100%'}}
              onClick={(event) => event.stopPropagation()}
              role="menu"
              style={{
                '--manga-image-action-count': actionCount,
              } as CSSProperties}
              transition={{duration: 0.2, ease: 'easeOut'}}
            >
              <div
                className="grid w-full gap-2"
                style={{
                  gridTemplateColumns: `repeat(${actionCount}, minmax(0, 1fr))`,
                }}
              >
                <MangaImageMenuButton
                  icon={Copy}
                  label={messages.reader.selection.copy}
                  onClick={() => {
                    void viewModel.handleCopy();
                  }}
                />
                <MangaImageMenuButton
                  icon={ExternalLink}
                  label={messages.reader.mangaImageMenu.openInNewTab}
                  onClick={viewModel.handleOpenInNewTab}
                />
                {viewModel.isChatGptEnabled ? (
                  <MangaImageMenuButton
                    disabled={!viewModel.isImageBlobReady}
                    icon={Bot}
                    label={messages.reader.selection.chatgpt}
                    onClick={viewModel.handleAskChatGpt}
                  />
                ) : null}
                {viewModel.isTranslateEnabled ? (
                  <MangaImageMenuButton
                    icon={Languages}
                    label={messages.reader.selection.translate}
                    onClick={viewModel.handleTranslate}
                  />
                ) : null}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {viewModel.toast ? <ReaderToast message={viewModel.toast.message} /> : null}
      {viewModel.translationDialog.isOpen ? (
        <ReaderTranslationDialog
          errorMessage={viewModel.translationDialog.errorMessage}
          isStreaming={viewModel.translationDialog.isStreaming}
          modelOptions={viewModel.translationModelOptions}
          onClose={viewModel.closeTranslationDialog}
          onModelChange={viewModel.changeTranslationModel}
          selectedModel={viewModel.selectedTranslationModel}
          status={viewModel.translationDialog.status}
          text={viewModel.translationDialog.text}
          thinkingText={viewModel.translationDialog.thinkingText}
        />
      ) : null}
    </>,
    portalContainer,
  );
}

function MangaImageMenuButton({
  disabled = false,
  icon: Icon,
  label,
  onClick,
}: {
  disabled?: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl bg-surface-muted px-1 py-2 text-[11px] font-semibold text-fg-secondary transition-colors hover:text-accent disabled:cursor-wait disabled:opacity-50 sm:flex-row sm:gap-2 sm:px-3 sm:py-3 sm:text-sm"
      disabled={disabled}
      onClick={onClick}
      role="menuitem"
      type="button"
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
