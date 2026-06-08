import type {PluginParseResult} from '../pluginContracts.js';
import type {TrackingSettingsRecord} from '../../types.js';
import {getAppSettingJson, upsertAppSettingJson} from '../../settings/appSettingsStore.js';

const kakuyomuTrackingSettingsKey = 'plugin_config:kakuyomu:tracking';
const defaultKakuyomuTrackingSettings: TrackingSettingsRecord = {
  downloadConcurrency: 4,
  downloadIntervalMs: 0,
  updateIntervalMinutes: 60,
};

export function getKakuyomuTrackingSettings(): TrackingSettingsRecord {
  const parsedValue = getAppSettingJson<Partial<TrackingSettingsRecord>>(kakuyomuTrackingSettingsKey);

  if (!parsedValue) {
    return defaultKakuyomuTrackingSettings;
  }

  return normalizeKakuyomuTrackingSettings(parsedValue);
}

export function updateKakuyomuTrackingSettings(input: TrackingSettingsRecord): TrackingSettingsRecord {
  const settings = normalizeKakuyomuTrackingSettings(input);

  upsertAppSettingJson(kakuyomuTrackingSettingsKey, settings);

  return settings;
}

export function parseKakuyomuTrackingSettingsInput(body: unknown): PluginParseResult<TrackingSettingsRecord> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const updateIntervalMinutes = parseInteger(body.updateIntervalMinutes);
  const downloadIntervalMs = parseInteger(body.downloadIntervalMs);
  const downloadConcurrency = parseInteger(body.downloadConcurrency);

  if (updateIntervalMinutes === null || updateIntervalMinutes < 1) {
    return {success: false, error: 'Update interval must be a positive integer.'};
  }

  if (downloadIntervalMs === null || downloadIntervalMs < 0) {
    return {success: false, error: 'Download interval must be a non-negative integer.'};
  }

  if (downloadConcurrency === null || downloadConcurrency < 1) {
    return {success: false, error: 'Download threads must be a positive integer.'};
  }

  return {
    success: true,
    data: {
      downloadConcurrency,
      downloadIntervalMs,
      updateIntervalMinutes,
    },
  };
}

function normalizeKakuyomuTrackingSettings(value: Partial<TrackingSettingsRecord>): TrackingSettingsRecord {
  return {
    downloadConcurrency: normalizePositiveInteger(value.downloadConcurrency, defaultKakuyomuTrackingSettings.downloadConcurrency),
    downloadIntervalMs: normalizeNonNegativeInteger(value.downloadIntervalMs, defaultKakuyomuTrackingSettings.downloadIntervalMs),
    updateIntervalMinutes: normalizePositiveInteger(
      value.updateIntervalMinutes,
      defaultKakuyomuTrackingSettings.updateIntervalMinutes,
    ),
  };
}

function normalizePositiveInteger(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback;
}

function normalizeNonNegativeInteger(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fallback;
}

function parseInteger(value: unknown) {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim()) {
    const parsedValue = Number.parseInt(value, 10);

    return Number.isInteger(parsedValue) && String(parsedValue) === value.trim() ? parsedValue : null;
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
