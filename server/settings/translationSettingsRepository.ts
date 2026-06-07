import {createLogger} from '../logger.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecretRecord,
  MissingSecretKeyError,
  type EncryptedSecretRecord,
} from './secretCrypto.js';
import type {
  TranslationProvider,
  TranslationSettingsInputRecord,
  TranslationSettingsStatusRecord,
} from '../types.js';

interface StoredTranslationSettings {
  deeplxApiKey?: EncryptedSecretRecord;
  deeplxBaseUrl: string;
  fullTextLoggingEnabled: boolean;
  model: string;
  openAiApiKey?: EncryptedSecretRecord;
  openAiBaseUrl: string;
  provider: TranslationProvider;
  targetLang: string;
}

const translationSettingsKey = 'translation_settings';
const defaultTranslationModel = 'gpt-5.5';
const defaultTranslationTargetLang = 'ZH';
const translationSettingsLogger = createLogger({component: 'translationSettingsRepository'});

export {MissingSecretKeyError};

export class InvalidTranslationSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTranslationSettingsError';
  }
}

export function getTranslationSettingsStatus(): TranslationSettingsStatusRecord {
  const settings = readStoredTranslationSettings();
  const activeApiKey = getActiveApiKey(settings);
  const activeBaseUrl = getActiveBaseUrl(settings);

  return {
    apiKeyConfigured: activeApiKey !== undefined,
    apiKeyMasked: activeApiKey ? 'Configured' : '',
    baseUrl: activeBaseUrl,
    deeplxApiKeyConfigured: settings.deeplxApiKey !== undefined,
    deeplxApiKeyMasked: settings.deeplxApiKey ? 'Configured' : '',
    deeplxBaseUrl: settings.deeplxBaseUrl,
    fullTextLoggingEnabled: settings.fullTextLoggingEnabled,
    model: settings.model,
    openAiApiKeyConfigured: settings.openAiApiKey !== undefined,
    openAiApiKeyMasked: settings.openAiApiKey ? 'Configured' : '',
    openAiBaseUrl: settings.openAiBaseUrl,
    provider: settings.provider,
    targetLang: settings.targetLang,
  };
}

export function getTranslationRuntimeSettings() {
  const settings = readStoredTranslationSettings();
  const apiKey = getActiveApiKey(settings);
  const baseUrl = getActiveBaseUrl(settings);

  if ((settings.provider !== 'openai' && settings.provider !== 'deeplx') || !apiKey || !baseUrl) {
    return null;
  }

  return {
    apiKey: decryptSecret(apiKey),
    baseUrl,
    fullTextLoggingEnabled: settings.fullTextLoggingEnabled,
    model: settings.model,
    provider: settings.provider,
    targetLang: settings.targetLang,
  };
}

export function isTranslationConfigured() {
  const settings = readStoredTranslationSettings();
  const apiKey = getActiveApiKey(settings);
  const baseUrl = getActiveBaseUrl(settings);

  return (
    apiKey !== undefined &&
    baseUrl !== '' &&
    (
      (settings.provider === 'openai' && settings.model !== '') ||
      (settings.provider === 'deeplx' && settings.targetLang !== '')
    )
  );
}

export function updateTranslationSettings(input: TranslationSettingsInputRecord): TranslationSettingsStatusRecord {
  const currentSettings = readStoredTranslationSettings();
  const normalizedInput = {
    apiKey: input.apiKey?.trim(),
    baseUrl: normalizeBaseUrl(input.baseUrl),
    fullTextLoggingEnabled: input.fullTextLoggingEnabled,
    model: input.model.trim() || defaultTranslationModel,
    provider: input.provider,
    targetLang: input.targetLang.trim().toUpperCase() || defaultTranslationTargetLang,
  };

  if (normalizedInput.provider === 'none') {
    const storedSettings: StoredTranslationSettings = {
      ...currentSettings,
      fullTextLoggingEnabled: normalizedInput.fullTextLoggingEnabled,
      provider: 'none',
    };

    saveTranslationSettings(storedSettings);
    translationSettingsLogger.info(
      {
        fullTextLoggingEnabled: normalizedInput.fullTextLoggingEnabled,
        provider: normalizedInput.provider,
      },
      'Updated encrypted translation settings',
    );
    return getTranslationSettingsStatus();
  }

  if (normalizedInput.provider !== 'openai' && normalizedInput.provider !== 'deeplx') {
    throw new InvalidTranslationSettingsError('Translation provider is invalid.');
  }

  if (!normalizedInput.baseUrl) {
    throw new InvalidTranslationSettingsError('Translation URL is required.');
  }

  if (normalizedInput.provider === 'openai' && !normalizedInput.model) {
    throw new InvalidTranslationSettingsError('OpenAI model is required.');
  }

  if (normalizedInput.provider === 'deeplx' && !normalizedInput.targetLang) {
    throw new InvalidTranslationSettingsError('DeepLX target language is required.');
  }

  const apiKey = normalizedInput.apiKey
    ? encryptSecret(normalizedInput.apiKey)
    : getProviderApiKey(currentSettings, normalizedInput.provider);

  if (!apiKey) {
    throw new InvalidTranslationSettingsError('Translation API key is required.');
  }

  const storedSettings: StoredTranslationSettings = {
    ...currentSettings,
    fullTextLoggingEnabled: normalizedInput.fullTextLoggingEnabled,
    provider: normalizedInput.provider,
  };

  if (normalizedInput.provider === 'openai') {
    storedSettings.openAiApiKey = apiKey;
    storedSettings.openAiBaseUrl = normalizedInput.baseUrl;
    storedSettings.model = normalizedInput.model;
  } else {
    storedSettings.deeplxApiKey = apiKey;
    storedSettings.deeplxBaseUrl = normalizedInput.baseUrl;
    storedSettings.targetLang = normalizedInput.targetLang;
  }

  saveTranslationSettings(storedSettings);

  translationSettingsLogger.info(
    {
      fullTextLoggingEnabled: normalizedInput.fullTextLoggingEnabled,
      provider: normalizedInput.provider,
    },
    'Updated encrypted translation settings',
  );

  return getTranslationSettingsStatus();
}

function readStoredTranslationSettings(): StoredTranslationSettings {
  const parsedValue = getAppSettingJson<Partial<StoredTranslationSettings> & {
    apiKey?: unknown;
    baseUrl?: unknown;
  }>(translationSettingsKey);

  if (!parsedValue) {
    return getDefaultTranslationSettings();
  }

  const provider = parsedValue.provider === 'openai' || parsedValue.provider === 'deeplx' ? parsedValue.provider : 'none';
  const legacyApiKey = isEncryptedSecretRecord(parsedValue.apiKey) ? parsedValue.apiKey : undefined;
  const legacyBaseUrl = typeof parsedValue.baseUrl === 'string' ? normalizeBaseUrl(parsedValue.baseUrl) : '';
  const openAiApiKey = isEncryptedSecretRecord(parsedValue.openAiApiKey)
    ? parsedValue.openAiApiKey
    : provider === 'openai'
      ? legacyApiKey
      : undefined;
  const deeplxApiKey = isEncryptedSecretRecord(parsedValue.deeplxApiKey)
    ? parsedValue.deeplxApiKey
    : provider === 'deeplx'
      ? legacyApiKey
      : undefined;

  return {
    ...(deeplxApiKey ? {deeplxApiKey} : {}),
    fullTextLoggingEnabled: parsedValue.fullTextLoggingEnabled === true,
    model: typeof parsedValue.model === 'string' && parsedValue.model.trim()
      ? parsedValue.model.trim()
      : defaultTranslationModel,
    ...(openAiApiKey ? {openAiApiKey} : {}),
    deeplxBaseUrl: typeof parsedValue.deeplxBaseUrl === 'string'
      ? normalizeBaseUrl(parsedValue.deeplxBaseUrl)
      : provider === 'deeplx'
        ? legacyBaseUrl
        : '',
    openAiBaseUrl: typeof parsedValue.openAiBaseUrl === 'string'
      ? normalizeBaseUrl(parsedValue.openAiBaseUrl)
      : provider === 'openai'
        ? legacyBaseUrl
        : '',
    provider,
    targetLang: typeof parsedValue.targetLang === 'string' && parsedValue.targetLang.trim()
      ? parsedValue.targetLang.trim().toUpperCase()
      : defaultTranslationTargetLang,
  };
}

function saveTranslationSettings(settings: StoredTranslationSettings) {
  upsertAppSettingJson(translationSettingsKey, settings);
}

function getDefaultTranslationSettings(): StoredTranslationSettings {
  return {
    deeplxBaseUrl: '',
    fullTextLoggingEnabled: false,
    model: defaultTranslationModel,
    openAiBaseUrl: '',
    provider: 'none',
    targetLang: defaultTranslationTargetLang,
  };
}

function getActiveApiKey(settings: StoredTranslationSettings) {
  return getProviderApiKey(settings, settings.provider);
}

function getProviderApiKey(settings: StoredTranslationSettings, provider: TranslationProvider) {
  if (provider === 'openai') {
    return settings.openAiApiKey;
  }

  if (provider === 'deeplx') {
    return settings.deeplxApiKey;
  }

  return undefined;
}

function getActiveBaseUrl(settings: StoredTranslationSettings) {
  if (settings.provider === 'openai') {
    return settings.openAiBaseUrl;
  }

  if (settings.provider === 'deeplx') {
    return settings.deeplxBaseUrl;
  }

  return '';
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}
