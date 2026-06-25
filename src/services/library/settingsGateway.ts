import type {
  PluginConfigStatus,
  PluginSettings,
  ReaderAppearanceSettings,
  ReaderCacheSettings,
  ReaderSelectionMenuSettings,
  TranslationSettings,
  UpdatePluginConfigRequest,
  UpdateTranslationSettingsRequest,
} from '@/features/library/models/types';
import {apiRequest} from '@/services/http/apiClient';

export interface SettingsGateway {
  getPluginConfig(pluginId: string): Promise<PluginConfigStatus>;
  getPluginSettings(): Promise<PluginSettings>;
  getReaderAppearanceSettings(): Promise<ReaderAppearanceSettings>;
  getShelfReaderAppearanceSettings(shelfId: string): Promise<ReaderAppearanceSettings | null>;
  getReaderCacheSettings(): Promise<ReaderCacheSettings>;
  getReaderSelectionMenuSettings(): Promise<ReaderSelectionMenuSettings>;
  getTranslationSettings(): Promise<TranslationSettings>;
  deleteShelfReaderAppearanceSettings(shelfId: string): Promise<void>;
  updatePluginConfig(pluginId: string, input: UpdatePluginConfigRequest): Promise<PluginConfigStatus>;
  updatePluginSettings(input: {enabledPluginIds: string[]}): Promise<PluginSettings>;
  updateReaderAppearanceSettings(input: ReaderAppearanceSettings): Promise<ReaderAppearanceSettings>;
  updateShelfReaderAppearanceSettings(
    shelfId: string,
    input: ReaderAppearanceSettings,
  ): Promise<ReaderAppearanceSettings>;
  updateReaderCacheSettings(input: ReaderCacheSettings): Promise<ReaderCacheSettings>;
  updateReaderSelectionMenuSettings(input: ReaderSelectionMenuSettings): Promise<ReaderSelectionMenuSettings>;
  updateTranslationSettings(input: UpdateTranslationSettingsRequest): Promise<TranslationSettings>;
}

export const settingsGateway: SettingsGateway = {
  async getPluginConfig(pluginId) {
    return apiRequest<PluginConfigStatus>(`/api/settings/plugins/${pluginId}/config`);
  },

  async getPluginSettings() {
    return apiRequest<PluginSettings>('/api/settings/plugins');
  },

  async getReaderAppearanceSettings() {
    return apiRequest<ReaderAppearanceSettings>('/api/settings/reader-appearance');
  },

  async getShelfReaderAppearanceSettings(shelfId) {
    return apiRequest<ReaderAppearanceSettings | null>(
      `/api/settings/reader-appearance/shelves/${encodeURIComponent(shelfId)}`,
    );
  },

  async getReaderCacheSettings() {
    return apiRequest<ReaderCacheSettings>('/api/settings/reader-cache');
  },

  async getReaderSelectionMenuSettings() {
    return apiRequest<ReaderSelectionMenuSettings>('/api/settings/reader-selection-menu');
  },

  async getTranslationSettings() {
    return apiRequest<TranslationSettings>('/api/settings/translation');
  },

  async deleteShelfReaderAppearanceSettings(shelfId) {
    await apiRequest(`/api/settings/reader-appearance/shelves/${encodeURIComponent(shelfId)}`, {
      method: 'DELETE',
    });
  },

  async updatePluginConfig(pluginId, input) {
    return apiRequest<PluginConfigStatus>(`/api/settings/plugins/${pluginId}/config`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },

  async updatePluginSettings(input) {
    return apiRequest<PluginSettings>('/api/settings/plugins', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },

  async updateReaderAppearanceSettings(input) {
    return apiRequest<ReaderAppearanceSettings>('/api/settings/reader-appearance', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },

  async updateShelfReaderAppearanceSettings(shelfId, input) {
    return apiRequest<ReaderAppearanceSettings>(
      `/api/settings/reader-appearance/shelves/${encodeURIComponent(shelfId)}`,
      {
        body: JSON.stringify(input),
        method: 'PUT',
      },
    );
  },

  async updateReaderCacheSettings(input) {
    return apiRequest<ReaderCacheSettings>('/api/settings/reader-cache', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },

  async updateReaderSelectionMenuSettings(input) {
    return apiRequest<ReaderSelectionMenuSettings>('/api/settings/reader-selection-menu', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },

  async updateTranslationSettings(input) {
    return apiRequest<TranslationSettings>('/api/settings/translation', {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },
};
