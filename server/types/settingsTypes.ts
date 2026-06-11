export type TranslationProvider = 'none' | 'openai' | 'deeplx';

export interface TranslationSettingsStatusRecord {
  apiKeyConfigured: boolean;
  apiKeyMasked: string;
  baseUrl: string;
  deeplxApiKeyConfigured: boolean;
  deeplxApiKeyMasked: string;
  deeplxBaseUrl: string;
  model: string;
  openAiApiKeyConfigured: boolean;
  openAiApiKeyMasked: string;
  openAiBaseUrl: string;
  provider: TranslationProvider;
  targetLang: string;
}

export interface TranslationSettingsInputRecord {
  apiKey?: string;
  baseUrl: string;
  model: string;
  provider: TranslationProvider;
  targetLang: string;
}
