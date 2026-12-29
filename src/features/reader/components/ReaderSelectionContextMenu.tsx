import {type Key, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {Bot, Copy, Languages, Search, Share2} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import type {ReaderSelectionMenuActionId} from '@/features/library/models/types';
import {messages} from '@/i18n';

import {ReaderTranslationDialog} from './ReaderTranslationDialog';
import {ReaderToast} from './ReaderToast';
import {useReaderPortalContainer} from './useReaderPortalContainer';
import {useReaderSelectionContextMenu} from './useReaderSelectionContextMenu';
import type {ReaderTouchSelectionController} from './useReaderTouchSelection';

interface ReaderSelectionContextMenuProps {
  bookId?: string;
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
  touchSelection: ReaderTouchSelectionController;
}

export function ReaderSelectionContextMenu({
  bookId,
  contentContainerRef,
  isEnabled,
  readerRef,
  touchSelection,
}: ReaderSelectionContextMenuProps) {
  const portalContainer = useReaderPortalContainer();
  const viewModel = useReaderSelectionContextMenu({
    bookId,
    contentContainerRef,
    isEnabled,
    readerRef,
    touchSelection,
  });
  const auxiliaryContent = (
    <>
      {viewModel.toast && <ReaderToast message={viewModel.toast.message} />}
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
    </>
  );

  return createPortal(
    <>
      <AnimatePresence>
        {viewModel.contextMenu && viewModel.menuActionIds.length > 0 ? (
          <motion.div
            key="reader-selection-menu"
            ref={viewModel.menuElementRef}
            animate={{opacity: 1}}
            className="fixed z-[200] flex items-center gap-1 overflow-hidden rounded-lg border border-border-subtle bg-surface px-1.5 py-1.5 text-sm font-semibold text-fg-primary shadow-lg"
            data-reader-selection-menu="true"
            data-reader-selection-ui="true"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => event.stopPropagation()}
            style={{
              left: viewModel.contextMenu.left,
              top: viewModel.contextMenu.top,
              width: viewModel.menuWidth,
            }}
            transition={{duration: 0.1, ease: 'linear'}}
          >
            {viewModel.menuActionIds.map((actionId) => {
              const action = menuActions[actionId];

              return (
                <ReaderSelectionMenuButton
                  key={actionId}
                  icon={action.icon}
                  label={action.label}
                  onClick={action.getHandler(viewModel)}
                />
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
      {auxiliaryContent}
    </>,
    portalContainer,
  );
}

const menuActions: Record<ReaderSelectionMenuActionId, {
  getHandler: (viewModel: ReturnType<typeof useReaderSelectionContextMenu>) => () => void;
  icon: typeof Copy;
  label: string;
}> = {
  chatgpt: {
    getHandler: (viewModel) => viewModel.handleAskChatGpt,
    icon: Bot,
    label: messages.reader.selection.chatgpt,
  },
  copy: {
    getHandler: (viewModel) => viewModel.handleCopy,
    icon: Copy,
    label: messages.reader.selection.copy,
  },
  search: {
    getHandler: (viewModel) => viewModel.handleSearch,
    icon: Search,
    label: messages.reader.selection.search,
  },
  share: {
    getHandler: (viewModel) => viewModel.handleShare,
    icon: Share2,
    label: messages.reader.selection.share,
  },
  translate: {
    getHandler: (viewModel) => viewModel.handleTranslate,
    icon: Languages,
    label: messages.reader.selection.translate,
  },
};

function ReaderSelectionMenuButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Copy;
  key?: Key;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="flex min-w-fit flex-1 items-center justify-center gap-1 rounded-md px-1 py-2 text-xs text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary md:gap-1.5 md:px-2.5 md:text-sm"
      onClick={onClick}
      type="button"
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
