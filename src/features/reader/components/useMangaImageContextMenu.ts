import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';

import type {
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
  ReaderSelectionMenuActionSettings,
  TranslationSettings,
} from '@/features/library/models/types';
import {readerSelectionMenuSettingsDefaults} from '@/features/reader/config/selectionMenuSettings';
import {
  copyMangaImage,
  getMangaImageBlob,
  type MangaImageActionTarget,
  openMangaImageInNewTab,
  shareMangaImageWithChatGpt,
} from '@/features/reader/models/mangaImageActions';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

import {
  closedReaderTranslationDialogState,
  type ReaderTranslationDialogState,
} from './ReaderTranslationDialog';
import {useMangaImageLongPress} from './useMangaImageLongPress';
import {useReaderToast} from './useReaderToast';

interface UseMangaImageContextMenuInput {
  bookId?: string;
  doublePageIncludesCover: boolean;
  isEnabled: boolean;
  onReaderActivity: () => void;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
  readerRef: RefObject<HTMLDivElement | null>;
  volumeId?: string;
}

export function useMangaImageContextMenu({
  bookId,
  doublePageIncludesCover,
  isEnabled,
  onReaderActivity,
  pageLayout,
  pageTurnDirection,
  readerRef,
  volumeId,
}: UseMangaImageContextMenuInput) {
  const [menuTarget, setMenuTarget] = useState<MangaImageActionTarget | null>(null);
  const [menuActions, setMenuActions] = useState<ReaderSelectionMenuActionSettings[]>(
    readerSelectionMenuSettingsDefaults.actions,
  );
  const [chatGptPrompt, setChatGptPrompt] = useState(
    readerSelectionMenuSettingsDefaults.chatGptPrompt,
  );
  const [translationSettings, setTranslationSettings] = useState<TranslationSettings | null>(null);
  const [translationDialog, setTranslationDialog] = useState<ReaderTranslationDialogState>(
    closedReaderTranslationDialogState,
  );
  const [isImageBlobReady, setIsImageBlobReady] = useState(false);
  const imageBlobRef = useRef<Blob | null>(null);
  const menuTargetRef = useRef<MangaImageActionTarget | null>(null);
  const {showToast, toast} = useReaderToast();
  const isChatGptEnabled = isMenuActionEnabled(menuActions, 'chatgpt');
  const isTranslateEnabled = isMenuActionEnabled(menuActions, 'translate');

  const closeMenu = useCallback(() => {
    setMenuTarget(null);
  }, []);

  const openMenu = useCallback((target: MangaImageActionTarget) => {
    menuTargetRef.current = target;
    imageBlobRef.current = null;
    setIsImageBlobReady(false);
    setMenuTarget(target);
    onReaderActivity();

    void getMangaImageBlob(target).then((imageBlob) => {
      if (menuTargetRef.current !== target) {
        return;
      }

      imageBlobRef.current = imageBlob;
      setIsImageBlobReady(true);
    });
  }, [onReaderActivity]);
  const {isPointerInteractionBlocked} = useMangaImageLongPress({
    isEnabled,
    onOpenMenu: openMenu,
    readerRef,
  });

  useEffect(() => {
    if (!isEnabled) {
      closeMenu();
      return;
    }

    let isCancelled = false;

    Promise.all([
      libraryGateway.getReaderSelectionMenuSettings(),
      libraryGateway.getTranslationSettings(),
    ]).then(([menuSettings, nextTranslationSettings]) => {
      if (isCancelled) {
        return;
      }

      setMenuActions(menuSettings.actions);
      setChatGptPrompt(menuSettings.chatGptPrompt);
      setTranslationSettings(nextTranslationSettings);
    }).catch(() => {
      if (isCancelled) {
        return;
      }

      setMenuActions(readerSelectionMenuSettingsDefaults.actions);
      setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
      setTranslationSettings(null);
    });

    return () => {
      isCancelled = true;
    };
  }, [closeMenu, isEnabled]);

  async function handleCopy() {
    const target = menuTargetRef.current;

    if (!target) {
      return;
    }

    closeMenu();
    await copyMangaImage(target, showToast);
  }

  function handleOpenInNewTab() {
    const target = menuTargetRef.current;

    if (!target) {
      return;
    }

    closeMenu();
    openMangaImageInNewTab(target);
  }

  function handleAskChatGpt() {
    const target = menuTargetRef.current;
    const imageBlob = imageBlobRef.current;

    if (!target || !imageBlob) {
      return;
    }

    closeMenu();
    void shareMangaImageWithChatGpt(target, chatGptPrompt, imageBlob, showToast);
  }

  function handleTranslate() {
    const target = menuTargetRef.current;

    if (!target) {
      return;
    }

    closeMenu();

    if (!translationSettings || translationSettings.provider === 'none') {
      setTranslationDialog({
        ...closedReaderTranslationDialogState,
        isOpen: true,
        text: messages.reader.mangaImageMenu.translationNotConfigured,
      });
      return;
    }

    if (translationSettings.provider !== 'openai') {
      setTranslationDialog({
        ...closedReaderTranslationDialogState,
        isOpen: true,
        text: messages.reader.mangaImageMenu.providerDoesNotAcceptImages(
          getTranslationProviderName(translationSettings.provider),
        ),
      });
      return;
    }

    setTranslationDialog({
      ...closedReaderTranslationDialogState,
      isOpen: true,
      isStreaming: true,
    });

    void libraryGateway.translateReaderSelection(
      {
        bookId,
        mangaImage: {
          doublePageIncludesCover,
          pageIndex: target.pageIndex,
          pageLayout,
          pageTurnDirection,
          volumeId: volumeId!,
        },
        prompt: chatGptPrompt,
        selectedText: '',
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
        errorMessage: error instanceof Error
          ? error.message
          : messages.reader.selection.translationFailed,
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
    closeMenu,
    closeTranslationDialog,
    handleAskChatGpt,
    handleCopy,
    handleOpenInNewTab,
    handleTranslate,
    isChatGptEnabled,
    isImageBlobReady,
    isPointerInteractionBlocked,
    isTranslateEnabled,
    menuTarget,
    toast,
    translationDialog,
  };
}

function isMenuActionEnabled(
  actions: ReaderSelectionMenuActionSettings[],
  actionId: 'chatgpt' | 'translate',
) {
  return actions.some((action) => action.id === actionId && action.enabled);
}

function getTranslationProviderName(provider: TranslationSettings['provider']) {
  return provider === 'deeplx' ? 'DeepLX' : 'OpenAI';
}
