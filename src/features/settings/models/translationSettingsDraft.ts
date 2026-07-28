import type {TranslationSettings} from '@/features/library/models/types';

export interface TranslationSettingsDraft {
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  provider: 'deeplx' | 'openai';
  targetLang: string;
}

export function getDefaultTranslationSettingsDraft(): TranslationSettingsDraft {
  return {
    apiKey: '',
    baseUrl: '',
    defaultModel: 'gpt-5.5',
    models: ['gpt-5.5'],
    provider: 'openai',
    targetLang: 'ZH',
  };
}

export function getDefaultTranslationSettings(): TranslationSettings {
  return {
    apiKeyConfigured: false,
    apiKeyMasked: '',
    baseUrl: '',
    defaultModel: 'gpt-5.5',
    deeplxApiKeyConfigured: false,
    deeplxApiKeyMasked: '',
    deeplxBaseUrl: '',
    models: ['gpt-5.5'],
    openAiApiKeyConfigured: false,
    openAiApiKeyMasked: '',
    openAiBaseUrl: '',
    provider: 'none',
    targetLang: 'ZH',
  };
}

export function toTranslationSettingsDraft(settings: TranslationSettings): TranslationSettingsDraft {
  const provider = settings.provider === 'deeplx' ? 'deeplx' : 'openai';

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

  return {
    apiKey: '',
    baseUrl: settings.openAiBaseUrl,
    defaultModel: settings.defaultModel,
    models: settings.models,
    targetLang: settings.targetLang,
  };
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
    defaultModel: previousModel === draft.defaultModel ? value : draft.defaultModel,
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
