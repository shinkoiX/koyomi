import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';

import {readerSelectionMenuSettingsDefaults} from '@/features/reader/config/selectionMenuSettings';
import {
  askChatGptWithReaderSelection,
  copyReaderSelectionText,
  isMobileBrowser,
  searchReaderSelectionText,
  shareReaderSelectionText,
} from '@/features/reader/models/readerSelectionActions';
import {getActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {libraryGateway} from '@/services/library/libraryGateway';

import {useReaderSelectionToast} from './useReaderSelectionToast';

interface UseReaderSelectionContextMenuInput {
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
}

interface ContextMenuState {
  left: number;
  text: string;
  top: number;
}

const desktopContextMenuWidth = 296;
const contextMenuHeight = 48;
const contextMenuMargin = 12;
const contextMenuVerticalGap = 10;
const selectionSettleDelayMs = 40;
const contextMenuHorizontalPadding = 12;
const contextMenuButtonWidth = 92;

export function useReaderSelectionContextMenu({
  contentContainerRef,
  isEnabled,
  readerRef,
}: UseReaderSelectionContextMenuInput) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [menuActions, setMenuActions] = useState(readerSelectionMenuSettingsDefaults.actions);
  const [chatGptPrompt, setChatGptPrompt] = useState(readerSelectionMenuSettingsDefaults.chatGptPrompt);
  const {clearToast, showToast, toast} = useReaderSelectionToast();
  const menuElementRef = useRef<HTMLDivElement | null>(null);
  const updateTimeoutRef = useRef<number | null>(null);
  const visibleMenuActionIds = menuActions
    .filter((action) => action.enabled)
    .filter((action) => action.id !== 'share' || isMobileBrowser())
    .map((action) => action.id);
  const menuWidth = getContextMenuWidth(visibleMenuActionIds.length);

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
        activeSelection.rect.left + activeSelection.rect.width / 2 - menuWidth / 2,
        menuWidth,
        window.innerWidth,
      ),
      text: activeSelection.text,
      top: clampPosition(top, contextMenuHeight, window.innerHeight),
    });
  }, [closeContextMenu, contentContainerRef, isEnabled, menuWidth]);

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
          setMenuActions(settings.actions);
          setChatGptPrompt(settings.chatGptPrompt);
        }
      } catch {
        if (!isCancelled) {
          setMenuActions(readerSelectionMenuSettingsDefaults.actions);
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
      clearToast();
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
    clearToast,
    closeContextMenu,
    contentContainerRef,
    contextMenu,
    isEnabled,
    readerRef,
    scheduleContextMenuUpdate,
    updateContextMenu,
  ]);

  function handleCopy() {
    if (!contextMenu) {
      return;
    }

    copyReaderSelectionText(contextMenu.text);
    clearTextSelection();
    closeContextMenu();
  }

  function handleSearch() {
    if (!contextMenu) {
      return;
    }

    searchReaderSelectionText(contextMenu.text);
    clearTextSelection();
    closeContextMenu();
  }

  function handleAskChatGpt() {
    if (!contextMenu) {
      return;
    }

    askChatGptWithReaderSelection(contextMenu.text, chatGptPrompt, showToast);
    clearTextSelection();
    closeContextMenu();
  }

  function handleShare() {
    if (!contextMenu) {
      return;
    }

    void shareReaderSelectionText(contextMenu.text, showToast);
    clearTextSelection();
    closeContextMenu();
  }

  return {
    contextMenu,
    handleAskChatGpt,
    handleCopy,
    handleSearch,
    handleShare,
    isMobile: isMobileBrowser(),
    menuElementRef,
    menuActionIds: visibleMenuActionIds,
    menuWidth,
    toast,
  };
}

function clampPosition(position: number, menuSize: number, viewportSize: number) {
  return Math.min(
    Math.max(position, contextMenuMargin),
    Math.max(contextMenuMargin, viewportSize - menuSize - contextMenuMargin),
  );
}

function getContextMenuWidth(actionCount: number) {
  if (actionCount <= 0) {
    return desktopContextMenuWidth;
  }

  return Math.max(
    128,
    actionCount * contextMenuButtonWidth + contextMenuHorizontalPadding,
  );
}

function clearTextSelection() {
  document.getSelection()?.removeAllRanges();
}
