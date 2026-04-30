import {useEffect, useRef, useState} from 'react';

import type {PluginDescriptor, PluginSettings} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const pluginSettingsFallback: PluginSettings = {
  enabledPluginIds: [],
  plugins: [],
};

export function usePluginSettingsViewModel() {
  const [settings, setSettings] = useState<PluginSettings>(pluginSettingsFallback);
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

  return {
    errorMessage,
    isLoading,
    isSaving,
    plugins: settings.plugins,
    togglePlugin,
  };
}
