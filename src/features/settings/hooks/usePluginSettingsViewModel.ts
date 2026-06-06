import {useEffect, useRef, useState} from 'react';

import type {PluginConfigStatus, PluginDescriptor, PluginSettings} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const pluginSettingsFallback: PluginSettings = {
  enabledPluginIds: [],
  plugins: [],
};

export function usePluginSettingsViewModel() {
  const [settings, setSettings] = useState<PluginSettings>(pluginSettingsFallback);
  const [configuringPlugin, setConfiguringPlugin] = useState<PluginDescriptor | null>(null);
  const [pluginConfigDraft, setPluginConfigDraft] = useState<Record<string, string>>({});
  const [pluginConfigPlaceholders, setPluginConfigPlaceholders] = useState<Record<string, string>>({});
  const [isLoadingPluginConfig, setIsLoadingPluginConfig] = useState(false);
  const [isSavingPluginConfig, setIsSavingPluginConfig] = useState(false);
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

  async function openPluginConfig(plugin: PluginDescriptor) {
    const fields = plugin.config?.fields ?? [];

    setConfiguringPlugin(plugin);
    setPluginConfigDraft(Object.fromEntries(fields.map((field) => [field.id, ''])));
    setPluginConfigPlaceholders({});
    setErrorMessage(null);

    if (!plugin.config) {
      return;
    }

    setIsLoadingPluginConfig(true);

    try {
      const configStatus = await libraryGateway.getPluginConfig(plugin.id);

      setPluginConfigDraft(Object.fromEntries(
        fields.map((field) => [field.id, getPluginConfigDraftValue(field.id, field.inputType, configStatus)]),
      ));
      setPluginConfigPlaceholders(Object.fromEntries(
        fields.map((field) => [field.id, getPluginConfigPlaceholder(field.id, field.inputType, configStatus)]),
      ));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.pluginsForm.loadFailed);
    } finally {
      setIsLoadingPluginConfig(false);
    }
  }

  function closePluginConfig() {
    if (isSavingPluginConfig) {
      return;
    }

    setConfiguringPlugin(null);
    setPluginConfigDraft({});
    setPluginConfigPlaceholders({});
  }

  async function savePluginConfig() {
    if (!configuringPlugin) {
      return;
    }

    setIsSavingPluginConfig(true);
    setErrorMessage(null);

    try {
      const savedConfig = await libraryGateway.updatePluginConfig(configuringPlugin.id, pluginConfigDraft);
      setSettings((current) => ({
        ...current,
        plugins: current.plugins.map((plugin) => (
          plugin.id === configuringPlugin.id ? {...plugin, configured: savedConfig.configured} : plugin
        )),
      }));
      setConfiguringPlugin(null);
      setPluginConfigDraft({});
      setPluginConfigPlaceholders({});
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.pluginsForm.configSaveFailed);
    } finally {
      setIsSavingPluginConfig(false);
    }
  }

  return {
    errorMessage,
    closePluginConfig,
    configuringPlugin,
    isLoadingPluginConfig,
    isLoading,
    isSaving,
    isSavingPluginConfig,
    openPluginConfig,
    pluginConfigDraft,
    pluginConfigPlaceholders,
    plugins: settings.plugins,
    savePluginConfig,
    setPluginConfigDraft,
    togglePlugin,
  };
}

function getPluginConfigDraftValue(
  fieldId: string,
  inputType: 'password' | 'text',
  configStatus: PluginConfigStatus,
) {
  if (inputType === 'password') {
    return '';
  }

  const value = configStatus[fieldId];

  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';
}

function getPluginConfigPlaceholder(
  fieldId: string,
  inputType: 'password' | 'text',
  configStatus: PluginConfigStatus,
) {
  if (inputType !== 'password') {
    return '';
  }

  const maskedValue = configStatus[`${fieldId}Masked`];

  return typeof maskedValue === 'string' ? maskedValue : '';
}
