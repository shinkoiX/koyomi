import {useEffect, useRef, useState} from 'react';

import {readerSelectionMenuSettingsDefaults} from '@/features/reader/config/selectionMenuSettings';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useReaderSelectionMenuSettingsViewModel() {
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

        setChatGptPrompt(settings.chatGptPrompt);
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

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
    void persistSettings(value);
  }

  function resetToDefault() {
    setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
    setErrorMessage(null);
    void persistSettings(readerSelectionMenuSettingsDefaults.chatGptPrompt);
  }

  async function persistSettings(nextChatGptPrompt: string) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await libraryGateway.updateReaderSelectionMenuSettings({
        chatGptPrompt: nextChatGptPrompt,
      });

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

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
    chatGptPrompt,
    errorMessage,
    isLoading,
    isSaving,
    resetToDefault,
    updateChatGptPrompt,
  };
}
