import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {Bot, Copy, Search, Share2} from 'lucide-react';

import {messages} from '@/i18n';
import {readerSelectionMenuSettingsDefaults} from '@/features/reader/config/selectionMenuSettings';
import {getActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {libraryGateway} from '@/services/library/libraryGateway';

interface ReaderSelectionContextMenuProps {
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
}

interface ContextMenuState {
  left: number;
  text: string;
  top: number;
}

interface ReaderSelectionToastState {
  message: string;
  timeoutId: number;
}

const desktopContextMenuWidth = 296;
const mobileContextMenuWidth = 384;
const contextMenuHeight = 48;
const contextMenuMargin = 12;
const contextMenuVerticalGap = 10;
const selectionSettleDelayMs = 40;

export function ReaderSelectionContextMenu({
  contentContainerRef,
  isEnabled,
  readerRef,
}: ReaderSelectionContextMenuProps) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [chatGptPrompt, setChatGptPrompt] = useState(readerSelectionMenuSettingsDefaults.chatGptPrompt);
  const [toast, setToast] = useState<ReaderSelectionToastState | null>(null);
  const menuElementRef = useRef<HTMLDivElement | null>(null);
  const updateTimeoutRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast((currentToast) => {
      if (currentToast) {
        window.clearTimeout(currentToast.timeoutId);
      }

      return {
        message,
        timeoutId: window.setTimeout(() => {
          setToast(null);
        }, 2400),
      };
    });
  }, []);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const clearPendingUpdate = useCallback(() => {
    if (updateTimeoutRef.current !== null) {
      window.clearTimeout(updateTimeoutRef.current);
      updateTimeoutRef.current = null;
    }
  }, []);

  const updateContextMenu = useCallback(() => {
    if (!isEnabled) {
      closeContextMenu();
      return;
    }

    const activeSelection = getActiveReaderTextSelection(contentContainerRef.current);

    if (!activeSelection) {
      closeContextMenu();
      return;
    }

    const isAbove = activeSelection.rect.top > contextMenuHeight + contextMenuMargin + contextMenuVerticalGap;
    const top = isAbove
      ? activeSelection.rect.top - contextMenuVerticalGap - contextMenuHeight
      : activeSelection.rect.bottom + contextMenuVerticalGap;

    setContextMenu({
      left: clampPosition(
        activeSelection.rect.left + activeSelection.rect.width / 2 - getContextMenuWidth() / 2,
        getContextMenuWidth(),
        window.innerWidth,
      ),
      text: activeSelection.text,
      top: clampPosition(top, contextMenuHeight, window.innerHeight),
    });
  }, [closeContextMenu, contentContainerRef, isEnabled]);

  const scheduleContextMenuUpdate = useCallback((delay = selectionSettleDelayMs) => {
    clearPendingUpdate();
    updateTimeoutRef.current = window.setTimeout(updateContextMenu, delay);
  }, [clearPendingUpdate, updateContextMenu]);

  useEffect(() => {
    let isCancelled = false;

    async function loadSelectionMenuSettings() {
      try {
        const settings = await libraryGateway.getReaderSelectionMenuSettings();

        if (!isCancelled) {
          setChatGptPrompt(settings.chatGptPrompt);
        }
      } catch {
        if (!isCancelled) {
          setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
        }
      }
    }

    void loadSelectionMenuSettings();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isEnabled) {
      closeContextMenu();
      return;
    }

    const readerElement = readerRef.current;
    const contentContainerElement = contentContainerRef.current;

    const handleContextMenu = (event: MouseEvent) => {
      if (
        !contentContainerElement
        || !(event.target instanceof Node)
        || !contentContainerElement.contains(event.target)
      ) {
        return;
      }

      const activeSelection = getActiveReaderTextSelection(contentContainerElement);

      if (!activeSelection) {
        closeContextMenu();
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      updateContextMenu();
    };

    const handleSelectionEnd = (event: Event) => {
      if (
        contentContainerElement
        && event.target instanceof Node
        && !contentContainerElement.contains(event.target)
      ) {
        return;
      }

      scheduleContextMenuUpdate();
    };

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeContextMenu();
      }
    };

    const handleDocumentKeyUp = () => {
      scheduleContextMenuUpdate();
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        contextMenu
        && contentContainerElement
        && event.target instanceof Node
        && !menuElementRef.current?.contains(event.target)
        && !contentContainerElement.contains(event.target)
      ) {
        closeContextMenu();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('pointerup', handleSelectionEnd);
    document.addEventListener('mouseup', handleSelectionEnd);
    document.addEventListener('touchend', handleSelectionEnd);
    document.addEventListener('keydown', handleDocumentKeyDown);
    document.addEventListener('keyup', handleDocumentKeyUp);
    window.addEventListener('resize', closeContextMenu);
    readerElement?.addEventListener('scroll', closeContextMenu);

    return () => {
      clearPendingUpdate();
      setToast((currentToast) => {
        if (currentToast) {
          window.clearTimeout(currentToast.timeoutId);
        }

        return null;
      });
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerup', handleSelectionEnd);
      document.removeEventListener('mouseup', handleSelectionEnd);
      document.removeEventListener('touchend', handleSelectionEnd);
      document.removeEventListener('keydown', handleDocumentKeyDown);
      document.removeEventListener('keyup', handleDocumentKeyUp);
      window.removeEventListener('resize', closeContextMenu);
      readerElement?.removeEventListener('scroll', closeContextMenu);
    };
  }, [
    clearPendingUpdate,
    closeContextMenu,
    contentContainerRef,
    contextMenu,
    isEnabled,
    readerRef,
    scheduleContextMenuUpdate,
    updateContextMenu,
  ]);

  if (!contextMenu) {
    return toast
      ? createPortal(<ReaderSelectionToast message={toast.message} />, document.body)
      : null;
  }

  return createPortal(
    <>
      <div
        ref={menuElementRef}
        className="fixed z-[200] flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-1.5 py-1.5 text-sm font-semibold text-fg-primary shadow-lg"
        onClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => event.stopPropagation()}
        style={{
          left: contextMenu.left,
          top: contextMenu.top,
          width: getContextMenuWidth(),
        }}
      >
        <button
          className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
          onClick={() => {
            copySelectedText(contextMenu.text);
            clearTextSelection();
            closeContextMenu();
          }}
          type="button"
        >
          <Copy className="h-4 w-4" />
          {messages.reader.selection.copy}
        </button>
        <button
          className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
          onClick={() => {
            searchSelectedText(contextMenu.text);
            clearTextSelection();
            closeContextMenu();
          }}
          type="button"
        >
          <Search className="h-4 w-4" />
          {messages.reader.selection.search}
        </button>
        <button
          className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
          onClick={() => {
            void askChatGpt(contextMenu.text, chatGptPrompt, showToast);
            clearTextSelection();
            closeContextMenu();
          }}
          type="button"
        >
          <Bot className="h-4 w-4" />
          {messages.reader.selection.chatgpt}
        </button>
        {isMobileBrowser() ? (
          <button
            className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
            onClick={() => {
              void shareSelectedText(contextMenu.text, showToast);
              clearTextSelection();
              closeContextMenu();
            }}
            type="button"
          >
            <Share2 className="h-4 w-4" />
            {messages.reader.selection.share}
          </button>
        ) : null}
      </div>
      {toast && <ReaderSelectionToast message={toast.message} />}
    </>,
    document.body,
  );
}

function ReaderSelectionToast({message}: {message: string}) {
  return (
    <div className="fixed bottom-24 left-1/2 z-[210] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-center text-sm font-semibold text-fg-primary shadow-lg">
      {message}
    </div>
  );
}

function clampPosition(position: number, menuSize: number, viewportSize: number) {
  return Math.min(
    Math.max(position, contextMenuMargin),
    Math.max(contextMenuMargin, viewportSize - menuSize - contextMenuMargin),
  );
}

function copySelectedText(text: string) {
  if (!navigator.clipboard) {
    copyTextWithTextarea(text);
    return;
  }

  navigator.clipboard.writeText(text).catch(() => {
    copyTextWithTextarea(text);
  });
}

function searchSelectedText(text: string) {
  window.open(`https://www.google.com/search?q=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

async function shareSelectedText(text: string, onError: (message: string) => void) {
  if (!navigator.share) {
    onError(messages.reader.selection.shareUnavailable);
    return;
  }

  try {
    await navigator.share({text});
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return;
    }

    onError(messages.reader.selection.shareFailed);
  }
}

function askChatGpt(text: string, chatGptPrompt: string, onError: (message: string) => void) {
  const encodedText = encodeURIComponent(buildChatGptPrompt(chatGptPrompt, text));
  const chatGptWebUrl = `https://chatgpt.com/?prompt=${encodedText}`;

  if (isMobileBrowser()) {
    openChatGptMobileApp(encodedText, chatGptWebUrl, onError);
    return;
  }

  window.open(chatGptWebUrl, '_blank', 'noopener,noreferrer');
}

function buildChatGptPrompt(chatGptPrompt: string, selectedText: string) {
  const trimmedPrompt = chatGptPrompt.trim();

  return trimmedPrompt ? `${trimmedPrompt}\n\n${selectedText}` : selectedText;
}

function openChatGptMobileApp(
  encodedText: string,
  fallbackUrl: string,
  onError: (message: string) => void,
) {
  let errorTimeout: number | null = window.setTimeout(() => {
    errorTimeout = null;
    onError(messages.reader.selection.chatgptOpenFailed);
    window.location.href = fallbackUrl;
  }, 1100);

  const cancelErrorPrompt = () => {
    if (document.hidden && errorTimeout !== null) {
      window.clearTimeout(errorTimeout);
      errorTimeout = null;
    }

    document.removeEventListener('visibilitychange', cancelErrorPrompt);
    window.removeEventListener('pagehide', cancelErrorPrompt);
  };

  document.addEventListener('visibilitychange', cancelErrorPrompt);
  window.addEventListener('pagehide', cancelErrorPrompt);

  try {
    window.location.href = `chatgpt://?prompt=${encodedText}`;
  } catch {
    if (errorTimeout !== null) {
      window.clearTimeout(errorTimeout);
      errorTimeout = null;
    }

    cancelErrorPrompt();
    onError(messages.reader.selection.chatgptOpenFailed);
    window.location.href = fallbackUrl;
  }
}

function isMobileBrowser() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function getContextMenuWidth() {
  return isMobileBrowser() ? mobileContextMenuWidth : desktopContextMenuWidth;
}

function clearTextSelection() {
  document.getSelection()?.removeAllRanges();
}

function copyTextWithTextarea(text: string) {
  const textareaElement = document.createElement('textarea');
  textareaElement.value = text;
  textareaElement.setAttribute('readonly', '');
  textareaElement.style.position = 'fixed';
  textareaElement.style.left = '-9999px';
  textareaElement.style.top = '0';

  document.body.appendChild(textareaElement);
  textareaElement.select();
  document.execCommand('copy');
  textareaElement.remove();
}
