import {
  InvalidPluginConfigError,
  type PluginParseResult,
} from '../pluginContracts.js';
import type {PluginConfigStatusRecord} from '../../types.js';
import {getAppSettingJson, upsertAppSettingJson} from '../../settings/appSettingsStore.js';
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecretRecord,
  MissingSecretKeyError,
  type EncryptedSecretRecord,
} from '../../settings/secretCrypto.js';
import type {AiIsbnConfigInput, AiIsbnRuntimeConfig} from './aiIsbnTypes.js';

export const aiIsbnPluginId = 'ai-isbn';

interface StoredAiIsbnConfig {
  apiKey: EncryptedSecretRecord;
  baseUrl: string;
  concurrency: number;
  model: string;
  timeoutMinutes: number;
}

export interface AiIsbnConfigStatus extends PluginConfigStatusRecord {
  apiKeyMasked: string;
  baseUrl: string;
  concurrency: number;
  configured: boolean;
  model: string;
  timeoutMinutes: number;
}

const defaultAiIsbnConcurrency = 3;
const defaultAiIsbnTimeoutMinutes = 5;

export {MissingSecretKeyError};

export function parseAiIsbnConfigInput(body: unknown): PluginParseResult<AiIsbnConfigInput> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const baseUrl = typeof body.baseUrl === 'string' ? normalizeBaseUrl(body.baseUrl) : '';
  const concurrency = parsePositiveInteger(body.concurrency, defaultAiIsbnConcurrency);
  const model = typeof body.model === 'string' ? body.model.trim() : '';
  const timeoutMinutes = parsePositiveInteger(body.timeoutMinutes, defaultAiIsbnTimeoutMinutes);

  if (!baseUrl || !model) {
    return {success: false, error: 'Base URL and model are required.'};
  }

  if (!apiKey && !readStoredAiIsbnConfig()) {
    return {success: false, error: 'API key is required.'};
  }

  return {
    data: {
      apiKey,
      baseUrl,
      concurrency,
      model,
      timeoutMinutes,
    },
    success: true,
  };
}

export function getAiIsbnConfigStatus(): AiIsbnConfigStatus {
  const config = readStoredAiIsbnConfig();

  if (!config) {
    return {
      apiKeyMasked: '',
      baseUrl: '',
      concurrency: defaultAiIsbnConcurrency,
      configured: false,
      model: '',
      timeoutMinutes: defaultAiIsbnTimeoutMinutes,
    };
  }

  return {
    apiKeyMasked: 'Configured',
    baseUrl: config.baseUrl,
    concurrency: config.concurrency,
    configured: true,
    model: config.model,
    timeoutMinutes: config.timeoutMinutes,
  };
}

export function getAiIsbnConfig(): AiIsbnRuntimeConfig | null {
  const config = readStoredAiIsbnConfig();

  if (!config) {
    return null;
  }

  return {
    apiKey: decryptSecret(config.apiKey),
    baseUrl: config.baseUrl,
    concurrency: config.concurrency,
    model: config.model,
    timeoutMs: config.timeoutMinutes * 60 * 1000,
  };
}

export function updateAiIsbnConfig(input: AiIsbnConfigInput): AiIsbnConfigStatus {
  const currentConfig = readStoredAiIsbnConfig();
  const normalizedInput = {
    apiKey: input.apiKey?.trim(),
    baseUrl: normalizeBaseUrl(input.baseUrl),
    concurrency: normalizePositiveInteger(input.concurrency, defaultAiIsbnConcurrency),
    model: input.model.trim(),
    timeoutMinutes: normalizePositiveInteger(input.timeoutMinutes, defaultAiIsbnTimeoutMinutes),
  };

  if (!normalizedInput.baseUrl || !normalizedInput.model) {
    throw new InvalidPluginConfigError('Base URL and model are required.');
  }

  if (!normalizedInput.apiKey && !currentConfig) {
    throw new InvalidPluginConfigError('API key is required.');
  }

  const storedConfig: StoredAiIsbnConfig = {
    apiKey: normalizedInput.apiKey ? encryptSecret(normalizedInput.apiKey) : currentConfig!.apiKey,
    baseUrl: normalizedInput.baseUrl,
    concurrency: normalizedInput.concurrency,
    model: normalizedInput.model,
    timeoutMinutes: normalizedInput.timeoutMinutes,
  };

  upsertAppSettingJson(getPluginConfigKey(aiIsbnPluginId), storedConfig);

  return getAiIsbnConfigStatus();
}

function readStoredAiIsbnConfig(): StoredAiIsbnConfig | null {
  const parsedValue = getAppSettingJson<Partial<StoredAiIsbnConfig>>(getPluginConfigKey(aiIsbnPluginId));

  if (!parsedValue) {
    return null;
  }

  if (
    !isEncryptedSecretRecord(parsedValue.apiKey)
    || typeof parsedValue.baseUrl !== 'string'
    || typeof parsedValue.model !== 'string'
    || parsedValue.baseUrl.trim() === ''
    || parsedValue.model.trim() === ''
  ) {
    return null;
  }

  return {
    apiKey: parsedValue.apiKey,
    baseUrl: normalizeBaseUrl(parsedValue.baseUrl),
    concurrency: normalizePositiveInteger(parsedValue.concurrency, defaultAiIsbnConcurrency),
    model: parsedValue.model.trim(),
    timeoutMinutes: normalizePositiveInteger(parsedValue.timeoutMinutes, defaultAiIsbnTimeoutMinutes),
  };
}

function parsePositiveInteger(value: unknown, fallback: number) {
  const parsedValue = typeof value === 'string' || typeof value === 'number'
    ? Number(value)
    : Number.NaN;

  return normalizePositiveInteger(parsedValue, fallback);
}

function normalizePositiveInteger(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback;
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

function getPluginConfigKey(pluginId: string) {
  return `plugin_config:${pluginId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
