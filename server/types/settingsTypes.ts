export type TranslationProvider = 'none' | 'openai' | 'gemini' | 'deeplx';

export interface TranslationSettingsStatusRecord {
  apiKeyConfigured: boolean;
  apiKeyMasked: string;
  baseUrl: string;
  defaultModel: string;
  deeplxApiKeyConfigured: boolean;
  deeplxApiKeyMasked: string;
  deeplxBaseUrl: string;
  geminiApiKeyConfigured: boolean;
  geminiApiKeyMasked: string;
  geminiBaseUrl: string;
  geminiDefaultModel: string;
  geminiModels: string[];
  models: string[];
  openAiApiKeyConfigured: boolean;
  openAiApiKeyMasked: string;
  openAiBaseUrl: string;
  openAiDefaultModel: string;
  openAiModels: string[];
  provider: TranslationProvider;
  targetLang: string;
}

export interface TranslationSettingsInputRecord {
  apiKey?: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  provider: TranslationProvider;
  targetLang: string;
}
