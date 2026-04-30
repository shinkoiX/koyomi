import {useEffect, useRef, useState} from 'react';

import type {
  ReaderSelectionMenuActionId,
  ReaderSelectionMenuActionSettings,
  TranslationSettings,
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
  const [translationDraft, setTranslationDraft] = useState<TranslationSettingsDraft>(getDefaultTranslationSettingsDraft());
  const [translationSettings, setTranslationSettings] = useState<TranslationSettings | null>(null);
  const [isTranslationDialogOpen, setIsTranslationDialogOpen] = useState(false);
  const [translationDialogErrorMessage, setTranslationDialogErrorMessage] = useState<string | null>(null);
  const [isSavingTranslationSettings, setIsSavingTranslationSettings] = useState(false);
  const saveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const [settings, nextTranslationSettings] = await Promise.all([
          libraryGateway.getReaderSelectionMenuSettings(),
          libraryGateway.getTranslationSettings(),
        ]);

        if (isCancelled) {
          return;
        }

        setActions(settings.actions);
        setChatGptPrompt(settings.chatGptPrompt);
        setTranslationSettings(nextTranslationSettings);
        setTranslationDraft(toTranslationSettingsDraft(nextTranslationSettings));
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setActions(readerSelectionMenuSettingsDefaults.actions);
        setChatGptPrompt(readerSelectionMenuSettingsDefaults.chatGptPrompt);
        setTranslationSettings(null);
        setTranslationDraft(getDefaultTranslationSettingsDraft());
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
    if (actionId === 'translate') {
      if (enabled) {
        openTranslationDialog();
        return;
      }

      const nextActions = actions.map((action) => action.id === actionId ? {...action, enabled} : action);

      if (nextActions.every((action) => !action.enabled)) {
        setErrorMessage(messages.settings.menuForm.atLeastOneAction);
        return;
      }

      setActions(nextActions);
      setErrorMessage(null);
      void persistSettings(chatGptPrompt, nextActions);
      void disableTranslation();
      return;
    }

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

  function updateTranslationDraft(nextDraft: Partial<TranslationSettingsDraft>) {
    setTranslationDraft((current) => ({
      ...current,
      ...(nextDraft.provider && nextDraft.provider !== current.provider
        ? getProviderTranslationDraft(translationSettings ?? getDefaultTranslationSettings(), nextDraft.provider)
        : {}),
      ...nextDraft,
    }));
    setErrorMessage(null);
    setTranslationDialogErrorMessage(null);
  }

  async function saveTranslationSettings() {
    setIsSavingTranslationSettings(true);
    setErrorMessage(null);
    setTranslationDialogErrorMessage(null);

    try {
      const savedSettings = await libraryGateway.updateTranslationSettings({
        apiKey: translationDraft.apiKey || undefined,
        baseUrl: translationDraft.baseUrl,
        fullTextLoggingEnabled: translationDraft.fullTextLoggingEnabled,
        model: translationDraft.model,
        provider: translationDraft.provider,
        targetLang: translationDraft.targetLang,
      });

      setTranslationSettings(savedSettings);
      setTranslationDraft(toTranslationSettingsDraft(savedSettings));
      const nextActions = actions.map((action) => action.id === 'translate' ? {...action, enabled: true} : action);
      setActions(nextActions);
      void persistSettings(chatGptPrompt, nextActions);
      setIsTranslationDialogOpen(false);
    } catch (error) {
      setTranslationDialogErrorMessage(error instanceof Error ? error.message : messages.settings.menuForm.saveFailed);
    } finally {
      setIsSavingTranslationSettings(false);
    }
  }

  function openTranslationDialog() {
    setTranslationDraft(toTranslationSettingsDraft(translationSettings ?? getDefaultTranslationSettings()));
    setTranslationDialogErrorMessage(null);
    setIsTranslationDialogOpen(true);
  }

  function closeTranslationDialog() {
    setTranslationDraft(toTranslationSettingsDraft(translationSettings ?? getDefaultTranslationSettings()));
    setTranslationDialogErrorMessage(null);
    setIsTranslationDialogOpen(false);
  }

  async function disableTranslation() {
    setIsSavingTranslationSettings(true);
    setErrorMessage(null);

    try {
      const savedSettings = await libraryGateway.updateTranslationSettings({
        baseUrl: translationSettings?.baseUrl ?? '',
        fullTextLoggingEnabled: translationSettings?.fullTextLoggingEnabled ?? false,
        model: translationSettings?.model ?? 'gpt-5.5',
        provider: 'none',
        targetLang: translationSettings?.targetLang ?? 'ZH',
      });

      setTranslationSettings(savedSettings);
      setTranslationDraft(toTranslationSettingsDraft(savedSettings));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.menuForm.saveFailed);
    } finally {
      setIsSavingTranslationSettings(false);
    }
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
    closeTranslationDialog,
    disableTranslation,
    isTranslationDialogOpen,
    isLoading,
    isSaving,
    isSavingTranslationSettings,
    moveAction,
    openTranslationDialog,
    reorderAction,
    resetToDefault,
    saveTranslationSettings,
    toggleAction,
    translationDraft,
    translationDialogErrorMessage,
    translationSettings,
    updateChatGptPrompt,
    updateTranslationDraft,
  };
}

interface TranslationSettingsDraft {
  apiKey: string;
  baseUrl: string;
  fullTextLoggingEnabled: boolean;
  model: string;
  provider: 'deeplx' | 'openai';
  targetLang: string;
}

function getDefaultTranslationSettingsDraft(): TranslationSettingsDraft {
  return {
    apiKey: '',
    baseUrl: '',
    fullTextLoggingEnabled: false,
    model: 'gpt-5.5',
    provider: 'openai',
    targetLang: 'ZH',
  };
}

function toTranslationSettingsDraft(settings: TranslationSettings): TranslationSettingsDraft {
  const provider = settings.provider === 'deeplx' ? 'deeplx' : 'openai';

  return {
    apiKey: '',
    fullTextLoggingEnabled: settings.fullTextLoggingEnabled,
    provider,
    ...getProviderTranslationDraft(settings, provider),
  };
}

function getDefaultTranslationSettings(): TranslationSettings {
  return {
    apiKeyConfigured: false,
    apiKeyMasked: '',
    baseUrl: '',
    deeplxApiKeyConfigured: false,
    deeplxApiKeyMasked: '',
    deeplxBaseUrl: '',
    fullTextLoggingEnabled: false,
    model: 'gpt-5.5',
    openAiApiKeyConfigured: false,
    openAiApiKeyMasked: '',
    openAiBaseUrl: '',
    provider: 'none',
    targetLang: 'ZH',
  };
}

function getProviderTranslationDraft(
  settings: TranslationSettings,
  provider: TranslationSettingsDraft['provider'],
): Omit<TranslationSettingsDraft, 'fullTextLoggingEnabled' | 'provider'> {
  if (provider === 'deeplx') {
    return {
      apiKey: '',
      baseUrl: settings.deeplxBaseUrl,
      model: settings.model,
      targetLang: settings.targetLang,
    };
  }

  return {
    apiKey: '',
    baseUrl: settings.openAiBaseUrl,
    model: settings.model,
    targetLang: settings.targetLang,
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
