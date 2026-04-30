import {useEffect, useRef, useState} from 'react';

import type {PluginDescriptor, PluginSettings, RakutenBooksPluginConfig} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const pluginSettingsFallback: PluginSettings = {
  enabledPluginIds: [],
  plugins: [],
};
const rakutenPluginId = 'rakuten-books';
const rakutenConfigFallback: RakutenBooksPluginConfig = {
  accessKeyMasked: '',
  applicationIdMasked: '',
  configured: false,
};

export function usePluginSettingsViewModel() {
  const [settings, setSettings] = useState<PluginSettings>(pluginSettingsFallback);
  const [rakutenConfig, setRakutenConfig] = useState<RakutenBooksPluginConfig>(rakutenConfigFallback);
  const [rakutenConfigDraft, setRakutenConfigDraft] = useState({accessKey: '', applicationId: ''});
  const [isRakutenConfigOpen, setIsRakutenConfigOpen] = useState(false);
  const [isSavingRakutenConfig, setIsSavingRakutenConfig] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const saveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const loadedSettings = await libraryGateway.getPluginSettings();

        if (isCancelled) {
          return;
        }

        setSettings(loadedSettings);
        if (loadedSettings.plugins.some((plugin) => plugin.id === rakutenPluginId)) {
          setRakutenConfig(await libraryGateway.getRakutenBooksPluginConfig());
        }
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setSettings(pluginSettingsFallback);
        setErrorMessage(error instanceof Error ? error.message : messages.settings.pluginsForm.loadFailed);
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

  function togglePlugin(plugin: PluginDescriptor, enabled: boolean) {
    if (plugin.locked) {
      return;
    }

    const enabledPluginIds = enabled
      ? [...settings.enabledPluginIds, plugin.id]
      : settings.enabledPluginIds.filter((pluginId) => pluginId !== plugin.id);

    const uniqueEnabledPluginIds = [...new Set<string>(enabledPluginIds)];
    setSettings({
      enabledPluginIds: uniqueEnabledPluginIds,
      plugins: settings.plugins.map((currentPlugin) => (
        currentPlugin.id === plugin.id ? {...currentPlugin, enabled} : currentPlugin
      )),
    });
    setErrorMessage(null);
    void persistSettings(uniqueEnabledPluginIds);
  }

  async function persistSettings(enabledPluginIds: string[]) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await libraryGateway.updatePluginSettings({enabledPluginIds});

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setSettings(savedSettings);
      setErrorMessage(null);
    } catch (error) {
      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.pluginsForm.saveFailed);
    } finally {
      if (saveRequestIdRef.current === requestId) {
        setIsSaving(false);
      }
    }
  }

  function openRakutenConfig() {
    setRakutenConfigDraft({accessKey: '', applicationId: ''});
    setIsRakutenConfigOpen(true);
    setErrorMessage(null);
  }

  function closeRakutenConfig() {
    if (isSavingRakutenConfig) {
      return;
    }

    setIsRakutenConfigOpen(false);
    setRakutenConfigDraft({accessKey: '', applicationId: ''});
  }

  async function saveRakutenConfig() {
    setIsSavingRakutenConfig(true);
    setErrorMessage(null);

    try {
      const savedConfig = await libraryGateway.updateRakutenBooksPluginConfig(rakutenConfigDraft);
      setRakutenConfig(savedConfig);
      setSettings((current) => ({
        ...current,
        plugins: current.plugins.map((plugin) => (
          plugin.id === rakutenPluginId ? {...plugin, configured: savedConfig.configured} : plugin
        )),
      }));
      setIsRakutenConfigOpen(false);
      setRakutenConfigDraft({accessKey: '', applicationId: ''});
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.pluginsForm.configSaveFailed);
    } finally {
      setIsSavingRakutenConfig(false);
    }
  }

  return {
    errorMessage,
    isLoading,
    isRakutenConfigOpen,
    isSaving,
    isSavingRakutenConfig,
    closeRakutenConfig,
    openRakutenConfig,
    plugins: settings.plugins,
    rakutenConfig,
    rakutenConfigDraft,
    saveRakutenConfig,
    setRakutenConfigDraft,
    togglePlugin,
  };
}
