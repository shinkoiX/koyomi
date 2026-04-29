import {type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {Bot, Copy, Search, Share2} from 'lucide-react';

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
        <ReaderSelectionMenuButton
          icon={Copy}
          label={messages.reader.selection.copy}
          onClick={viewModel.handleCopy}
        />
        <ReaderSelectionMenuButton
          icon={Search}
          label={messages.reader.selection.search}
          onClick={viewModel.handleSearch}
        />
        <ReaderSelectionMenuButton
          icon={Bot}
          label={messages.reader.selection.chatgpt}
          onClick={viewModel.handleAskChatGpt}
        />
        {viewModel.isMobile ? (
          <ReaderSelectionMenuButton
            icon={Share2}
            label={messages.reader.selection.share}
            onClick={viewModel.handleShare}
          />
        ) : null}
      </div>
      {viewModel.toast && <ReaderSelectionToast message={viewModel.toast.message} />}
    </>,
    document.body,
  );
}

function ReaderSelectionMenuButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Copy;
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
