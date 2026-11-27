import {createLogger} from '../logger.js';
import {invalidTranslationModelMessage, parseTranslationModel} from '../translation/translationModel.js';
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
  defaultModel: string;
  deeplxApiKey?: EncryptedSecretRecord;
  deeplxBaseUrl: string;
  geminiApiKey?: EncryptedSecretRecord;
  geminiBaseUrl: string;
  geminiDefaultModel: string;
  geminiModels: string[];
  models: string[];
  openAiApiKey?: EncryptedSecretRecord;
  openAiBaseUrl: string;
  provider: TranslationProvider;
  targetLang: string;
}

const translationSettingsKey = 'translation_settings';
const defaultTranslationTargetLang = 'ZH';
const translationSettingsLogger = createLogger({component: 'translationSettingsRepository'});

export {MissingSecretKeyError};

export class InvalidTranslationSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTranslationSettingsError';
  }
}

export function isLlmTranslationProvider(
  provider: TranslationProvider,
): provider is 'openai' | 'gemini' {
  return provider === 'openai' || provider === 'gemini';
}

export function getTranslationSettingsStatus(): TranslationSettingsStatusRecord {
  const settings = readStoredTranslationSettings();
  const activeApiKey = getActiveApiKey(settings);
  const activeBaseUrl = getActiveBaseUrl(settings);
  const activeModels = getActiveModels(settings);
  const activeDefaultModel = getActiveDefaultModel(settings);

  return {
    apiKeyConfigured: activeApiKey !== undefined,
    apiKeyMasked: activeApiKey ? 'Configured' : '',
    baseUrl: activeBaseUrl,
    defaultModel: activeDefaultModel,
    deeplxApiKeyConfigured: settings.deeplxApiKey !== undefined,
    deeplxApiKeyMasked: settings.deeplxApiKey ? 'Configured' : '',
    deeplxBaseUrl: settings.deeplxBaseUrl,
    geminiApiKeyConfigured: settings.geminiApiKey !== undefined,
    geminiApiKeyMasked: settings.geminiApiKey ? 'Configured' : '',
    geminiBaseUrl: settings.geminiBaseUrl,
    geminiDefaultModel: settings.geminiDefaultModel,
    geminiModels: settings.geminiModels,
    models: activeModels,
    openAiApiKeyConfigured: settings.openAiApiKey !== undefined,
    openAiApiKeyMasked: settings.openAiApiKey ? 'Configured' : '',
    openAiBaseUrl: settings.openAiBaseUrl,
    openAiDefaultModel: settings.defaultModel,
    openAiModels: settings.models,
    provider: settings.provider,
    targetLang: settings.targetLang,
  };
}

export function getTranslationRuntimeSettings() {
  const settings = readStoredTranslationSettings();
  const apiKey = getActiveApiKey(settings);
  const baseUrl = getActiveBaseUrl(settings);

  if (settings.provider === 'none' || !apiKey || !baseUrl) {
    return null;
  }

  return {
    apiKey: decryptSecret(apiKey),
    baseUrl,
    defaultModel: getActiveDefaultModel(settings),
    models: getActiveModels(settings),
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
      (isLlmTranslationProvider(settings.provider) && getActiveModels(settings).length > 0) ||
      (settings.provider === 'deeplx' && settings.targetLang !== '')
    )
  );
}

export function updateTranslationSettings(input: TranslationSettingsInputRecord): TranslationSettingsStatusRecord {
  const currentSettings = readStoredTranslationSettings();
  const models = input.models.map((model) => model.trim());
  const normalizedInput = {
    apiKey: input.apiKey?.trim(),
    baseUrl: normalizeBaseUrl(input.baseUrl),
    defaultModel: input.defaultModel.trim(),
    models,
    provider: input.provider,
    targetLang: input.targetLang.trim().toUpperCase() || defaultTranslationTargetLang,
  };

  if (isLlmTranslationProvider(normalizedInput.provider)) {
    validateTranslationModels(normalizedInput.models, normalizedInput.defaultModel);
  }

  if (normalizedInput.provider === 'none') {
    const storedSettings: StoredTranslationSettings = {
      ...currentSettings,
      provider: 'none',
    };

    saveTranslationSettings(storedSettings);
    translationSettingsLogger.info(
      {
        provider: normalizedInput.provider,
      },
      'Updated encrypted translation settings',
    );
    return getTranslationSettingsStatus();
  }

  if (
    normalizedInput.provider !== 'openai'
    && normalizedInput.provider !== 'gemini'
    && normalizedInput.provider !== 'deeplx'
  ) {
    throw new InvalidTranslationSettingsError('Translation provider is invalid.');
  }

  if (!normalizedInput.baseUrl) {
    throw new InvalidTranslationSettingsError('Translation URL is required.');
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
    provider: normalizedInput.provider,
  };

  if (normalizedInput.provider === 'openai') {
    storedSettings.openAiApiKey = apiKey;
    storedSettings.openAiBaseUrl = normalizedInput.baseUrl;
    storedSettings.defaultModel = normalizedInput.defaultModel;
    storedSettings.models = normalizedInput.models;
  } else if (normalizedInput.provider === 'gemini') {
    storedSettings.geminiApiKey = apiKey;
    storedSettings.geminiBaseUrl = normalizedInput.baseUrl;
    storedSettings.geminiDefaultModel = normalizedInput.defaultModel;
    storedSettings.geminiModels = normalizedInput.models;
  } else {
    storedSettings.deeplxApiKey = apiKey;
    storedSettings.deeplxBaseUrl = normalizedInput.baseUrl;
    storedSettings.targetLang = normalizedInput.targetLang;
  }

  saveTranslationSettings(storedSettings);

  translationSettingsLogger.info(
    {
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
    model?: unknown;
  }>(translationSettingsKey);

  if (!parsedValue) {
    return getDefaultTranslationSettings();
  }

  const provider = isStoredProvider(parsedValue.provider) ? parsedValue.provider : 'none';
  const legacyApiKey = isEncryptedSecretRecord(parsedValue.apiKey) ? parsedValue.apiKey : undefined;
  const legacyBaseUrl = typeof parsedValue.baseUrl === 'string' ? normalizeBaseUrl(parsedValue.baseUrl) : '';
  const openAiApiKey = isEncryptedSecretRecord(parsedValue.openAiApiKey)
    ? parsedValue.openAiApiKey
    : provider === 'openai'
      ? legacyApiKey
      : undefined;
  const geminiApiKey = isEncryptedSecretRecord(parsedValue.geminiApiKey)
    ? parsedValue.geminiApiKey
    : provider === 'gemini'
      ? legacyApiKey
      : undefined;
  const deeplxApiKey = isEncryptedSecretRecord(parsedValue.deeplxApiKey)
    ? parsedValue.deeplxApiKey
    : provider === 'deeplx'
      ? legacyApiKey
      : undefined;
  const models = normalizeStoredTranslationModels(parsedValue.models, parsedValue.model);
  const defaultModel = resolveStoredDefaultModel(parsedValue.defaultModel, models);
  const geminiModels = normalizeStoredTranslationModels(parsedValue.geminiModels, undefined);
  const geminiDefaultModel = resolveStoredDefaultModel(parsedValue.geminiDefaultModel, geminiModels);

  return {
    defaultModel,
    ...(deeplxApiKey ? {deeplxApiKey} : {}),
    deeplxBaseUrl: typeof parsedValue.deeplxBaseUrl === 'string'
      ? normalizeBaseUrl(parsedValue.deeplxBaseUrl)
      : provider === 'deeplx'
        ? legacyBaseUrl
        : '',
    ...(geminiApiKey ? {geminiApiKey} : {}),
    geminiBaseUrl: typeof parsedValue.geminiBaseUrl === 'string'
      ? normalizeBaseUrl(parsedValue.geminiBaseUrl)
      : provider === 'gemini'
        ? legacyBaseUrl
        : '',
    geminiDefaultModel,
    geminiModels,
    models,
    ...(openAiApiKey ? {openAiApiKey} : {}),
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

function isStoredProvider(value: unknown): value is TranslationProvider {
  return value === 'openai' || value === 'gemini' || value === 'deeplx';
}

function saveTranslationSettings(settings: StoredTranslationSettings) {
  upsertAppSettingJson(translationSettingsKey, settings);
}

function getDefaultTranslationSettings(): StoredTranslationSettings {
  return {
    defaultModel: '',
    deeplxBaseUrl: '',
    geminiBaseUrl: '',
    geminiDefaultModel: '',
    geminiModels: [],
    models: [],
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

  if (provider === 'gemini') {
    return settings.geminiApiKey;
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

  if (settings.provider === 'gemini') {
    return settings.geminiBaseUrl;
  }

  if (settings.provider === 'deeplx') {
    return settings.deeplxBaseUrl;
  }

  return '';
}

function getActiveModels(settings: StoredTranslationSettings) {
  return settings.provider === 'gemini' ? settings.geminiModels : settings.models;
}

function getActiveDefaultModel(settings: StoredTranslationSettings) {
  return settings.provider === 'gemini' ? settings.geminiDefaultModel : settings.defaultModel;
}

function resolveStoredDefaultModel(defaultModel: unknown, models: string[]) {
  return typeof defaultModel === 'string' && models.includes(defaultModel.trim())
    ? defaultModel.trim()
    : models[0] ?? '';
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

function validateTranslationModels(models: string[], defaultModel: string) {
  if (models.length === 0) {
    throw new InvalidTranslationSettingsError('At least one translation model is required.');
  }

  if (models.some((model) => model === '')) {
    throw new InvalidTranslationSettingsError('Translation model names cannot be empty.');
  }

  if (models.some((model) => !parseTranslationModel(model))) {
    throw new InvalidTranslationSettingsError(invalidTranslationModelMessage);
  }

  if (new Set(models).size !== models.length) {
    throw new InvalidTranslationSettingsError('Translation model names must be unique.');
  }

  if (!defaultModel) {
    throw new InvalidTranslationSettingsError('Default translation model is required.');
  }

  if (!models.includes(defaultModel)) {
    throw new InvalidTranslationSettingsError('Default translation model must be in the model list.');
  }
}

function normalizeStoredTranslationModels(models: unknown, legacyModel: unknown) {
  if (Array.isArray(models)) {
    const normalizedModels = models
      .filter((model): model is string => typeof model === 'string')
      .map((model) => model.trim())
      .filter((model) => model !== '');
    const uniqueModels = [...new Set(normalizedModels)];

    if (uniqueModels.length > 0) {
      return uniqueModels;
    }
  }

  if (typeof legacyModel === 'string' && legacyModel.trim()) {
    return [legacyModel.trim()];
  }

  return [];
}
