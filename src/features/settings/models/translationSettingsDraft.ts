import type {TranslationSettings} from '@/features/library/models/types';

export interface TranslationSettingsDraft {
  apiKey: string;
  baseUrl: string;
  model: string;
  provider: 'deeplx' | 'openai';
  targetLang: string;
}

export function getDefaultTranslationSettingsDraft(): TranslationSettingsDraft {
  return {
    apiKey: '',
    baseUrl: '',
    model: 'gpt-5.5',
    provider: 'openai',
    targetLang: 'ZH',
  };
}

export function getDefaultTranslationSettings(): TranslationSettings {
  return {
    apiKeyConfigured: false,
    apiKeyMasked: '',
    baseUrl: '',
    deeplxApiKeyConfigured: false,
    deeplxApiKeyMasked: '',
    deeplxBaseUrl: '',
    model: 'gpt-5.5',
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
      model: settings.model,
      targetLang: settings.targetLang,
    };
  }

  return {
    apiKey: '',
    baseUrl: settings.openAiBaseUrl,
    model: settings.model,
    targetLang: settings.targetLang,
  };
}
