import type {
  MangaReaderAppearanceSettings,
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
import {
  invalidateRouteDataCache,
  loadStaleWhileRevalidateRouteData,
  writeRouteDataCache,
} from '@/services/library/routeDataCache';

export interface SettingsGateway {
  getPluginConfig(pluginId: string): Promise<PluginConfigStatus>;
  getPluginSettings(): Promise<PluginSettings>;
  getMangaReaderAppearanceSettings(): Promise<MangaReaderAppearanceSettings>;
  getShelfMangaReaderAppearanceSettings(shelfId: string): Promise<MangaReaderAppearanceSettings | null>;
  getReaderAppearanceSettings(): Promise<ReaderAppearanceSettings>;
  getShelfReaderAppearanceSettings(shelfId: string): Promise<ReaderAppearanceSettings | null>;
  getReaderCacheSettings(): Promise<ReaderCacheSettings>;
  getReaderSelectionMenuSettings(): Promise<ReaderSelectionMenuSettings>;
  getTranslationSettings(): Promise<TranslationSettings>;
  deleteShelfMangaReaderAppearanceSettings(shelfId: string): Promise<void>;
  deleteShelfReaderAppearanceSettings(shelfId: string): Promise<void>;
  updateMangaReaderAppearanceSettings(input: MangaReaderAppearanceSettings): Promise<MangaReaderAppearanceSettings>;
  updateShelfMangaReaderAppearanceSettings(
    shelfId: string,
    input: MangaReaderAppearanceSettings,
  ): Promise<MangaReaderAppearanceSettings>;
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

  async getMangaReaderAppearanceSettings() {
    return loadStaleWhileRevalidateRouteData(
      mangaReaderAppearanceSettingsCacheKey,
      () => apiRequest<MangaReaderAppearanceSettings>('/api/settings/manga-reader-appearance'),
    );
  },

  async getShelfMangaReaderAppearanceSettings(shelfId) {
    return loadStaleWhileRevalidateRouteData(
      getShelfMangaReaderAppearanceSettingsCacheKey(shelfId),
      () => apiRequest<MangaReaderAppearanceSettings | null>(
        `/api/settings/manga-reader-appearance/shelves/${encodeURIComponent(shelfId)}`,
      ),
    );
  },

  async getReaderAppearanceSettings() {
    return loadStaleWhileRevalidateRouteData(
      readerAppearanceSettingsCacheKey,
      () => apiRequest<ReaderAppearanceSettings>('/api/settings/reader-appearance'),
    );
  },

  async getShelfReaderAppearanceSettings(shelfId) {
    return loadStaleWhileRevalidateRouteData(
      getShelfReaderAppearanceSettingsCacheKey(shelfId),
      () => apiRequest<ReaderAppearanceSettings | null>(
        `/api/settings/reader-appearance/shelves/${encodeURIComponent(shelfId)}`,
      ),
    );
  },

  async getReaderCacheSettings() {
    return loadStaleWhileRevalidateRouteData(
      readerCacheSettingsCacheKey,
      () => apiRequest<ReaderCacheSettings>('/api/settings/reader-cache'),
    );
  },

  async getReaderSelectionMenuSettings() {
    return apiRequest<ReaderSelectionMenuSettings>('/api/settings/reader-selection-menu');
  },

  async getTranslationSettings() {
    return apiRequest<TranslationSettings>('/api/settings/translation');
  },

  async deleteShelfMangaReaderAppearanceSettings(shelfId) {
    await apiRequest(`/api/settings/manga-reader-appearance/shelves/${encodeURIComponent(shelfId)}`, {
      method: 'DELETE',
    });
    invalidateRouteDataCache(getShelfMangaReaderAppearanceSettingsCacheKey(shelfId));
  },

  async deleteShelfReaderAppearanceSettings(shelfId) {
    await apiRequest(`/api/settings/reader-appearance/shelves/${encodeURIComponent(shelfId)}`, {
      method: 'DELETE',
    });
    invalidateRouteDataCache(getShelfReaderAppearanceSettingsCacheKey(shelfId));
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

  async updateMangaReaderAppearanceSettings(input) {
    const settings = await apiRequest<MangaReaderAppearanceSettings>('/api/settings/manga-reader-appearance', {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    writeRouteDataCache(mangaReaderAppearanceSettingsCacheKey, settings);
    return settings;
  },

  async updateShelfMangaReaderAppearanceSettings(shelfId, input) {
    const settings = await apiRequest<MangaReaderAppearanceSettings>(
      `/api/settings/manga-reader-appearance/shelves/${encodeURIComponent(shelfId)}`,
      {
        body: JSON.stringify(input),
        method: 'PUT',
      },
    );

    writeRouteDataCache(getShelfMangaReaderAppearanceSettingsCacheKey(shelfId), settings);
    return settings;
  },

  async updateReaderAppearanceSettings(input) {
    const settings = await apiRequest<ReaderAppearanceSettings>('/api/settings/reader-appearance', {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    writeRouteDataCache(readerAppearanceSettingsCacheKey, settings);
    return settings;
  },

  async updateShelfReaderAppearanceSettings(shelfId, input) {
    const settings = await apiRequest<ReaderAppearanceSettings>(
      `/api/settings/reader-appearance/shelves/${encodeURIComponent(shelfId)}`,
      {
        body: JSON.stringify(input),
        method: 'PUT',
      },
    );

    writeRouteDataCache(getShelfReaderAppearanceSettingsCacheKey(shelfId), settings);
    return settings;
  },

  async updateReaderCacheSettings(input) {
    const settings = await apiRequest<ReaderCacheSettings>('/api/settings/reader-cache', {
      body: JSON.stringify(input),
      method: 'PUT',
    });

    writeRouteDataCache(readerCacheSettingsCacheKey, settings);
    return settings;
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

export function seedReaderAppearanceSettingsCache(
  shelfId: string,
  globalSettings: ReaderAppearanceSettings,
  shelfSettings: ReaderAppearanceSettings | null,
) {
  writeRouteDataCache(readerAppearanceSettingsCacheKey, globalSettings);
  writeRouteDataCache(getShelfReaderAppearanceSettingsCacheKey(shelfId), shelfSettings);
}

export function seedMangaReaderAppearanceSettingsCache(
  shelfId: string,
  globalSettings: MangaReaderAppearanceSettings,
  shelfSettings: MangaReaderAppearanceSettings | null,
) {
  writeRouteDataCache(mangaReaderAppearanceSettingsCacheKey, globalSettings);
  writeRouteDataCache(getShelfMangaReaderAppearanceSettingsCacheKey(shelfId), shelfSettings);
}

export function seedReaderCacheSettingsCache(settings: ReaderCacheSettings) {
  writeRouteDataCache(readerCacheSettingsCacheKey, settings);
}

const mangaReaderAppearanceSettingsCacheKey = 'settings:manga-reader-appearance';
const readerAppearanceSettingsCacheKey = 'settings:reader-appearance';
const readerCacheSettingsCacheKey = 'settings:reader-cache';

function getShelfMangaReaderAppearanceSettingsCacheKey(shelfId: string) {
  return `settings:shelf:${shelfId}:manga-reader-appearance`;
}

function getShelfReaderAppearanceSettingsCacheKey(shelfId: string) {
  return `settings:shelf:${shelfId}:reader-appearance`;
}
