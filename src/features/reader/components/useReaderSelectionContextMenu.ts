import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';

import {readerSelectionMenuSettingsDefaults} from '@/features/reader/config/selectionMenuSettings';
import {
  askChatGptWithReaderSelection,
  copyReaderSelectionText,
  isMobileBrowser,
  searchReaderSelectionText,
  shareReaderSelectionText,
} from '@/features/reader/models/readerSelectionActions';
import {nativeReaderSelectionAdapter} from '@/features/reader/models/readerSelectionAdapters';
import {
  clampReaderSelectionMenuPosition,
  getReaderSelectionMenuWidth,
} from '@/features/reader/models/readerSelectionMenuPosition';
import type {ReaderSelectionSource} from '@/features/reader/models/readerSelectionTypes';
import {getActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

import {useReaderToast} from './useReaderToast';
import type {ReaderTouchSelectionController} from './useReaderTouchSelection';

interface UseReaderSelectionContextMenuInput {
  bookId?: string;
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
  touchSelection: ReaderTouchSelectionController;
}

interface ContextMenuState {
  left: number;
  source: ReaderSelectionSource;
  text: string;
  top: number;
}

interface TranslationDialogState {
  cacheHit: boolean;
  errorMessage: string | null;
  isOpen: boolean;
  isStreaming: boolean;
  text: string;
}

const contextMenuHeight = 48;
const contextMenuMargin = 12;
const contextMenuVerticalGap = 10;
const selectionSettleDelayMs = 40;
const desktopContextMenuButtonWidth = 104;
const mobileContextMenuButtonWidth = 86;
const maxVisibleContextMenuActions = 4;

export function useReaderSelectionContextMenu({
  bookId,
  contentContainerRef,
  isEnabled,
  readerRef,
  touchSelection,
}: UseReaderSelectionContextMenuInput) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [menuActions, setMenuActions] = useState(readerSelectionMenuSettingsDefaults.actions);
  const [chatGptPrompt, setChatGptPrompt] = useState(readerSelectionMenuSettingsDefaults.chatGptPrompt);
  const [isTranslationConfigured, setIsTranslationConfigured] = useState(false);
  const [translationDialog, setTranslationDialog] = useState<TranslationDialogState>({
    cacheHit: false,
    errorMessage: null,
    isOpen: false,
    isStreaming: false,
    text: '',
  });
  const {clearToast, showToast, toast} = useReaderToast();
  const menuElementRef = useRef<HTMLDivElement | null>(null);
  const selectionPaintFrameRef = useRef<number | null>(null);
  const selectionPointerActiveRef = useRef(false);
  const updateTimeoutRef = useRef<number | null>(null);
  const visibleMenuActionIds = menuActions
    .filter((action) => action.enabled)
    .filter((action) => action.id !== 'share' || isMobileBrowser())
    .filter((action) => action.id !== 'translate' || isTranslationConfigured)
    .slice(0, maxVisibleContextMenuActions)
    .map((action) => action.id);
  const menuWidth = getReaderSelectionMenuWidth(
    visibleMenuActionIds.length,
    isMobileBrowser() ? mobileContextMenuButtonWidth : desktopContextMenuButtonWidth,
    window.innerWidth,
  );

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const clearPendingUpdate = useCallback(() => {
    if (updateTimeoutRef.current !== null) {
      window.clearTimeout(updateTimeoutRef.current);
      updateTimeoutRef.current = null;
    }

    if (selectionPaintFrameRef.current !== null) {
      window.cancelAnimationFrame(selectionPaintFrameRef.current);
      selectionPaintFrameRef.current = null;
    }
  }, []);

  const updateContextMenu = useCallback(() => {
    if (!isEnabled) {
      closeContextMenu();
      return;
    }

    const isTouchSelectionReady = touchSelection.presentation?.phase === 'selected';
    const selectionAdapter = isTouchSelectionReady
      ? touchSelection.adapter
      : nativeReaderSelectionAdapter;
    const activeSelection = getActiveReaderTextSelection(
      contentContainerRef.current,
      selectionAdapter,
    );

    if (!activeSelection) {
      closeContextMenu();
      return;
    }

    const isAbove = activeSelection.rect.top > contextMenuHeight + contextMenuMargin + contextMenuVerticalGap;
    const top = isAbove
      ? activeSelection.rect.top - contextMenuVerticalGap - contextMenuHeight
      : activeSelection.rect.bottom + contextMenuVerticalGap;

    setContextMenu({
      left: clampReaderSelectionMenuPosition(
        activeSelection.rect.left + activeSelection.rect.width / 2 - menuWidth / 2,
        menuWidth,
        window.innerWidth,
      ),
      source: selectionAdapter.source,
      text: activeSelection.text,
      top: clampReaderSelectionMenuPosition(top, contextMenuHeight, window.innerHeight),
    });
  }, [
    closeContextMenu,
    contentContainerRef,
    isEnabled,
    menuWidth,
    touchSelection.adapter,
    touchSelection.presentation?.phase,
  ]);

  const scheduleContextMenuUpdate = useCallback((delay = selectionSettleDelayMs) => {
    clearPendingUpdate();
    updateTimeoutRef.current = window.setTimeout(() => {
      updateTimeoutRef.current = null;
      // Give the native selection a painted frame before mounting the menu portal.
      selectionPaintFrameRef.current = window.requestAnimationFrame(() => {
        selectionPaintFrameRef.current = window.requestAnimationFrame(() => {
          selectionPaintFrameRef.current = null;
          updateContextMenu();
        });
      });
    }, delay);
  }, [clearPendingUpdate, updateContextMenu]);

  useEffect(() => {
    let isCancelled = false;

    async function loadSelectionMenuSettings() {
      try {
        const [settings, translationSettings] = await Promise.all([
          libraryGateway.getReaderSelectionMenuSettings(),
          libraryGateway.getTranslationSettings(),
        ]);

        if (!isCancelled) {
          setMenuActions(settings.actions);
          setChatGptPrompt(settings.chatGptPrompt);
          setIsTranslationConfigured(
            (translationSettings.provider === 'openai' || translationSettings.provider === 'deeplx') &&
            translationSettings.apiKeyConfigured &&
            translationSettings.baseUrl.trim() !== '' &&
            (translationSettings.provider === 'deeplx' || translationSettings.model.trim() !== '') &&
            (translationSettings.provider === 'openai' || translationSettings.targetLang.trim() !== ''),
          );
        }
      } catch {
        if (!isCancelled) {
          setMenuActions(readerSelectionMenuSettingsDefaults.actions);
          setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
          setIsTranslationConfigured(false);
        }
      }
    }

    void loadSelectionMenuSettings();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (touchSelection.presentation?.phase === 'selected') {
      scheduleContextMenuUpdate(0);
      return;
    }

    if (touchSelection.adapter.isActive()) {
      clearPendingUpdate();
      closeContextMenu();
    }
  }, [
    clearPendingUpdate,
    closeContextMenu,
    scheduleContextMenuUpdate,
    touchSelection.adapter,
    touchSelection.presentation?.phase,
  ]);

  useEffect(() => {
    if (!isEnabled) {
      closeContextMenu();
      return;
    }

    const readerElement = readerRef.current;

    const handleContextMenu = (event: MouseEvent) => {
      const contentContainerElement = contentContainerRef.current;
      const eventTargetElement = event.target instanceof Element
        ? event.target
        : event.target instanceof Node
          ? event.target.parentElement
          : null;
      const readerContentElement = eventTargetElement?.closest('.reader-content');

      if (
        !contentContainerElement
        || !readerContentElement
        || !contentContainerElement.contains(readerContentElement)
      ) {
        return;
      }

      if (!getActiveReaderTextSelection(contentContainerElement)) {
        return;
      }

      event.preventDefault();
    };

    const handleSelectionEnd = (event: Event) => {
      if (touchSelection.adapter.isActive()) {
        return;
      }

      const contentContainerElement = contentContainerRef.current;
      const selectionPointerWasActive = selectionPointerActiveRef.current;
      selectionPointerActiveRef.current = false;

      if (
        !selectionPointerWasActive
        && contentContainerElement
        && event.target instanceof Node
        && !contentContainerElement.contains(event.target)
      ) {
        return;
      }

      scheduleContextMenuUpdate();
    };

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        clearPendingUpdate();
        closeContextMenu();
      }
    };

    const handleDocumentKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        return;
      }

      scheduleContextMenuUpdate();
    };

    const handleViewportChange = () => {
      clearPendingUpdate();
      closeContextMenu();
    };

    const handlePointerDown = (event: PointerEvent) => {
      const contentContainerElement = contentContainerRef.current;

      if (!(event.target instanceof Node) || menuElementRef.current?.contains(event.target)) {
        return;
      }

      selectionPointerActiveRef.current = Boolean(contentContainerElement?.contains(event.target));
      clearPendingUpdate();
      closeContextMenu();
    };

    const handleSelectionChange = () => {
      if (touchSelection.adapter.isActive()) {
        return;
      }

      const contentContainerElement = contentContainerRef.current;
      const activeSelection = getActiveReaderTextSelection(contentContainerElement);

      if (!activeSelection) {
        clearPendingUpdate();
        closeContextMenu();
        return;
      }

      if (!selectionPointerActiveRef.current) {
        scheduleContextMenuUpdate();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('pointercancel', handleSelectionEnd);
    document.addEventListener('pointerup', handleSelectionEnd);
    document.addEventListener('mouseup', handleSelectionEnd);
    document.addEventListener('selectionchange', handleSelectionChange);
    document.addEventListener('touchend', handleSelectionEnd);
    document.addEventListener('keydown', handleDocumentKeyDown);
    document.addEventListener('keyup', handleDocumentKeyUp);
    window.addEventListener('resize', handleViewportChange);
    readerElement?.addEventListener('scroll', handleViewportChange);

    return () => {
      clearPendingUpdate();
      clearToast();
      selectionPointerActiveRef.current = false;
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointercancel', handleSelectionEnd);
      document.removeEventListener('pointerup', handleSelectionEnd);
      document.removeEventListener('mouseup', handleSelectionEnd);
      document.removeEventListener('selectionchange', handleSelectionChange);
      document.removeEventListener('touchend', handleSelectionEnd);
      document.removeEventListener('keydown', handleDocumentKeyDown);
      document.removeEventListener('keyup', handleDocumentKeyUp);
      window.removeEventListener('resize', handleViewportChange);
      readerElement?.removeEventListener('scroll', handleViewportChange);
    };
  }, [
    clearPendingUpdate,
    clearToast,
    closeContextMenu,
    contentContainerRef,
    isEnabled,
    readerRef,
    scheduleContextMenuUpdate,
    updateContextMenu,
    touchSelection.adapter,
  ]);

  function handleCopy() {
    if (!contextMenu) {
      return;
    }

    copyReaderSelectionText(contextMenu.text);
    clearTextSelection(contextMenu.source, touchSelection);
    closeContextMenu();
  }

  function handleSearch() {
    if (!contextMenu) {
      return;
    }

    searchReaderSelectionText(contextMenu.text);
    clearTextSelection(contextMenu.source, touchSelection);
    closeContextMenu();
  }

  function handleAskChatGpt() {
    if (!contextMenu) {
      return;
    }

    askChatGptWithReaderSelection(contextMenu.text, chatGptPrompt, showToast);
    clearTextSelection(contextMenu.source, touchSelection);
    closeContextMenu();
  }

  function handleShare() {
    if (!contextMenu) {
      return;
    }

    void shareReaderSelectionText(contextMenu.text, showToast);
    clearTextSelection(contextMenu.source, touchSelection);
    closeContextMenu();
  }

  function handleTranslate() {
    if (!contextMenu) {
      return;
    }

    const selectedText = contextMenu.text;
    clearTextSelection(contextMenu.source, touchSelection);
    closeContextMenu();
    setTranslationDialog({
      cacheHit: false,
      errorMessage: null,
      isOpen: true,
      isStreaming: true,
      text: '',
    });

    void libraryGateway.translateReaderSelection(
      {
        bookId,
        selectedText,
      },
      {
        onDone: ({cacheHit}) => {
          setTranslationDialog((current) => ({
            ...current,
            cacheHit,
            isStreaming: false,
          }));
        },
        onError: (message) => {
          setTranslationDialog((current) => ({
            ...current,
            errorMessage: message,
            isStreaming: false,
          }));
        },
        onText: (text) => {
          setTranslationDialog((current) => ({
            ...current,
            text: `${current.text}${text}`,
          }));
        },
      },
    ).catch((error) => {
      setTranslationDialog((current) => ({
        ...current,
        errorMessage: error instanceof Error ? error.message : messages.reader.selection.translationFailed,
        isStreaming: false,
      }));
    });
  }

  function closeTranslationDialog() {
    setTranslationDialog((current) => ({
      ...current,
      isOpen: false,
    }));
  }

  return {
    contextMenu,
    closeTranslationDialog,
    handleAskChatGpt,
    handleCopy,
    handleSearch,
    handleShare,
    handleTranslate,
    menuElementRef,
    menuActionIds: visibleMenuActionIds,
    menuWidth,
    toast,
    translationDialog,
  };
}

function clearTextSelection(
  source: ReaderSelectionSource,
  touchSelection: ReaderTouchSelectionController,
) {
  if (source === 'custom-touch') {
    touchSelection.clearSelection();
    return;
  }

  nativeReaderSelectionAdapter.clear();
}
