import {useEffect, useRef, useState} from 'react';

import type {
  ReaderSelectionMenuActionId,
  ReaderSelectionMenuActionSettings,
} from '@/features/library/models/types';
import {readerSelectionMenuSettingsDefaults} from '@/features/reader/config/selectionMenuSettings';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useReaderSelectionMenuSettingsViewModel() {
  const [actions, setActions] = useState(readerSelectionMenuSettingsDefaults.actions);
  const [chatGptPrompt, setChatGptPrompt] = useState(readerSelectionMenuSettingsDefaults.chatGptPrompt);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const saveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const settings = await libraryGateway.getReaderSelectionMenuSettings();

        if (isCancelled) {
          return;
        }

        setActions(settings.actions);
        setChatGptPrompt(settings.chatGptPrompt);
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setActions(readerSelectionMenuSettingsDefaults.actions);
        setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
        setErrorMessage(error instanceof Error ? error.message : messages.settings.menuForm.loadFailed);
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      isCancelled = true;
    };
  }, []);

  function updateChatGptPrompt(value: string) {
    setChatGptPrompt(value);
    setErrorMessage(null);
    void persistSettings(value, actions);
  }

  function reorderAction(activeActionId: ReaderSelectionMenuActionId, targetActionId: ReaderSelectionMenuActionId) {
    if (activeActionId === targetActionId) {
      return;
    }

    const nextActions = moveActionBefore(actions, activeActionId, targetActionId);
    setActions(nextActions);
    setErrorMessage(null);
    void persistSettings(chatGptPrompt, nextActions);
  }

  function moveAction(actionId: ReaderSelectionMenuActionId, direction: -1 | 1) {
    const currentIndex = actions.findIndex((action) => action.id === actionId);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= actions.length) {
      return;
    }

    const nextActions = [...actions];
    const [action] = nextActions.splice(currentIndex, 1);
    nextActions.splice(targetIndex, 0, action);
    setActions(nextActions);
    setErrorMessage(null);
    void persistSettings(chatGptPrompt, nextActions);
  }

  function toggleAction(actionId: ReaderSelectionMenuActionId, enabled: boolean) {
    const nextActions = actions.map((action) => action.id === actionId ? {...action, enabled} : action);

    if (nextActions.every((action) => !action.enabled)) {
      setErrorMessage(messages.settings.menuForm.atLeastOneAction);
      return;
    }

    setActions(nextActions);
    setErrorMessage(null);
    void persistSettings(chatGptPrompt, nextActions);
  }

  function resetToDefault() {
    setActions(readerSelectionMenuSettingsDefaults.actions);
    setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
    setErrorMessage(null);
    void persistSettings(
      readerSelectionMenuSettingsDefaults.chatGptPrompt,
      readerSelectionMenuSettingsDefaults.actions,
    );
  }

  async function persistSettings(nextChatGptPrompt: string, nextActions: ReaderSelectionMenuActionSettings[]) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await libraryGateway.updateReaderSelectionMenuSettings({
        actions: nextActions,
        chatGptPrompt: nextChatGptPrompt,
      });

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setActions(savedSettings.actions);
      setChatGptPrompt(savedSettings.chatGptPrompt);
      setErrorMessage(null);
    } catch (error) {
      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.menuForm.saveFailed);
    } finally {
      if (saveRequestIdRef.current === requestId) {
        setIsSaving(false);
      }
    }
  }

  return {
    actions,
    chatGptPrompt,
    errorMessage,
    isLoading,
    isSaving,
    moveAction,
    reorderAction,
    resetToDefault,
    toggleAction,
    updateChatGptPrompt,
  };
}

function moveActionBefore(
  actions: ReaderSelectionMenuActionSettings[],
  activeActionId: ReaderSelectionMenuActionId,
  targetActionId: ReaderSelectionMenuActionId,
) {
  const activeIndex = actions.findIndex((action) => action.id === activeActionId);
  const targetIndex = actions.findIndex((action) => action.id === targetActionId);

  if (activeIndex < 0 || targetIndex < 0) {
    return actions;
  }

  const nextActions = [...actions];
  const [activeAction] = nextActions.splice(activeIndex, 1);
  nextActions.splice(activeIndex < targetIndex ? targetIndex - 1 : targetIndex, 0, activeAction);
  return nextActions;
}
