import type {TranslationProvider, TranslationSettings} from '@/features/library/models/types';

export const defaultGeminiBaseUrl = 'https://generativelanguage.googleapis.com/v1beta';

export interface TranslationSettingsDraft {
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  provider: 'deeplx' | 'gemini' | 'openai';
  targetLang: string;
}

export function isLlmTranslationProvider(
  provider: TranslationProvider | undefined,
): provider is 'openai' | 'gemini' {
  return provider === 'openai' || provider === 'gemini';
}

export function getDefaultTranslationSettingsDraft(): TranslationSettingsDraft {
  return {
    apiKey: '',
    baseUrl: '',
    defaultModel: '',
    models: [''],
    provider: 'openai',
    targetLang: 'ZH',
  };
}

export function getDefaultTranslationSettings(): TranslationSettings {
  return {
    apiKeyConfigured: false,
    apiKeyMasked: '',
    baseUrl: '',
    defaultModel: '',
    deeplxApiKeyConfigured: false,
    deeplxApiKeyMasked: '',
    deeplxBaseUrl: '',
    geminiApiKeyConfigured: false,
    geminiApiKeyMasked: '',
    geminiBaseUrl: '',
    geminiDefaultModel: '',
    geminiModels: [],
    models: [],
    openAiApiKeyConfigured: false,
    openAiApiKeyMasked: '',
    openAiBaseUrl: '',
    openAiDefaultModel: '',
    openAiModels: [],
    provider: 'none',
    targetLang: 'ZH',
  };
}

export function toTranslationSettingsDraft(settings: TranslationSettings): TranslationSettingsDraft {
  const provider: TranslationSettingsDraft['provider'] = settings.provider === 'deeplx'
    ? 'deeplx'
    : settings.provider === 'gemini'
      ? 'gemini'
      : 'openai';

  return {
    apiKey: '',
    provider,
    ...getProviderTranslationDraft(settings, provider),
  };
}

export function getProviderTranslationDraft(
  settings: TranslationSettings,
  provider: TranslationSettingsDraft['provider'],
): Omit<TranslationSettingsDraft, 'provider'> {
  if (provider === 'deeplx') {
    return {
      apiKey: '',
      baseUrl: settings.deeplxBaseUrl,
      defaultModel: settings.defaultModel,
      models: settings.models,
      targetLang: settings.targetLang,
    };
  }

  if (provider === 'gemini') {
    return {
      apiKey: '',
      baseUrl: settings.geminiBaseUrl || defaultGeminiBaseUrl,
      defaultModel: settings.geminiDefaultModel,
      models: settings.geminiModels.length > 0 ? settings.geminiModels : [''],
      targetLang: settings.targetLang,
    };
  }

  const openAiModels = settings.openAiModels.length > 0
    ? settings.openAiModels
    : settings.provider === 'openai'
      ? settings.models
      : [];
  const openAiDefaultModel = settings.openAiDefaultModel
    || (settings.provider === 'openai' ? settings.defaultModel : '');

  return {
    apiKey: '',
    baseUrl: settings.openAiBaseUrl,
    defaultModel: openAiDefaultModel,
    models: openAiModels.length > 0 ? openAiModels : [''],
    targetLang: settings.targetLang,
  };
}

export function isProviderApiKeyConfigured(
  settings: TranslationSettings | null,
  provider: TranslationSettingsDraft['provider'],
) {
  if (!settings) {
    return false;
  }

  if (provider === 'deeplx') {
    return settings.deeplxApiKeyConfigured;
  }

  if (provider === 'gemini') {
    return settings.geminiApiKeyConfigured;
  }

  return settings.openAiApiKeyConfigured;
}

export function updateTranslationDraftModel(
  draft: TranslationSettingsDraft,
  index: number,
  value: string,
): TranslationSettingsDraft {
  const previousModel = draft.models[index];
  const models = draft.models.map((model, modelIndex) => modelIndex === index ? value : model);

  return {
    ...draft,
    defaultModel: previousModel !== '' && previousModel === draft.defaultModel ? value : draft.defaultModel,
    models,
  };
}

export function removeTranslationDraftModel(
  draft: TranslationSettingsDraft,
  index: number,
): TranslationSettingsDraft {
  if (draft.models.length === 1) {
    return draft;
  }

  const removedModel = draft.models[index];
  const models = draft.models.filter((_, modelIndex) => modelIndex !== index);

  return {
    ...draft,
    defaultModel: removedModel === draft.defaultModel ? models[0] : draft.defaultModel,
    models,
  };
}
