import {type Key, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {Bot, Copy, Search, Share2} from 'lucide-react';

import type {ReaderSelectionMenuActionId} from '@/features/library/models/types';
import {messages} from '@/i18n';

import {useReaderSelectionContextMenu} from './useReaderSelectionContextMenu';

interface ReaderSelectionContextMenuProps {
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
}

export function ReaderSelectionContextMenu({
  contentContainerRef,
  isEnabled,
  readerRef,
}: ReaderSelectionContextMenuProps) {
  const viewModel = useReaderSelectionContextMenu({
    contentContainerRef,
    isEnabled,
    readerRef,
  });

  if (!viewModel.contextMenu) {
    return viewModel.toast
      ? createPortal(<ReaderSelectionToast message={viewModel.toast.message} />, document.body)
      : null;
  }

  if (viewModel.menuActionIds.length === 0) {
    return viewModel.toast
      ? createPortal(<ReaderSelectionToast message={viewModel.toast.message} />, document.body)
      : null;
  }

  return createPortal(
    <>
      <div
        ref={viewModel.menuElementRef}
        className="fixed z-[200] flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-1.5 py-1.5 text-sm font-semibold text-fg-primary shadow-lg"
        onClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => event.stopPropagation()}
        style={{
          left: viewModel.contextMenu.left,
          top: viewModel.contextMenu.top,
          width: viewModel.menuWidth,
        }}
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
      </div>
      {viewModel.toast && <ReaderSelectionToast message={viewModel.toast.message} />}
    </>,
    document.body,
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
      className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
      onClick={onClick}
      type="button"
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function ReaderSelectionToast({message}: {message: string}) {
  return (
    <div className="fixed bottom-24 left-1/2 z-[210] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-center text-sm font-semibold text-fg-primary shadow-lg">
      {message}
    </div>
  );
}
