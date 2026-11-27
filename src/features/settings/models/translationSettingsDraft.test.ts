import assert from 'node:assert/strict';
import test from 'node:test';

import {
  defaultGeminiBaseUrl,
  getDefaultTranslationSettings,
  getDefaultTranslationSettingsDraft,
  getProviderTranslationDraft,
  isProviderApiKeyConfigured,
  removeTranslationDraftModel,
  updateTranslationDraftModel,
  toTranslationSettingsDraft,
} from './translationSettingsDraft';

test('starts without a configured model and requires an explicit default selection', () => {
  const settings = getDefaultTranslationSettings();
  assert.equal(settings.defaultModel, '');
  assert.deepEqual(settings.models, []);
  assert.deepEqual(toTranslationSettingsDraft(settings), getDefaultTranslationSettingsDraft());
  const draft = updateTranslationDraftModel(getDefaultTranslationSettingsDraft(), 0, 'my-model@high');
  assert.deepEqual(draft.models, ['my-model@high']);
  assert.equal(draft.defaultModel, '');
});

test('maintains an explicit default while editing translation models', () => {
  const initialDraft = getDefaultTranslationSettingsDraft();
  const withEmptyModel = {
    ...initialDraft,
    defaultModel: 'my-model',
    models: ['my-model', ''],
  };

  assert.deepEqual(withEmptyModel.models, ['my-model', '']);

  const withSecondModel = updateTranslationDraftModel(withEmptyModel, 1, 'gpt-fast');

  const withRenamedDefault = updateTranslationDraftModel(withSecondModel, 0, 'gpt-default');
  assert.equal(withRenamedDefault.defaultModel, 'gpt-default');
  assert.deepEqual(withRenamedDefault.models, ['gpt-default', 'gpt-fast']);

  const withSelectedDefault = {
    ...withRenamedDefault,
    defaultModel: 'gpt-fast',
  };
  const withoutSelectedDefault = removeTranslationDraftModel(withSelectedDefault, 1);
  assert.equal(withoutSelectedDefault.defaultModel, 'gpt-default');
  assert.deepEqual(withoutSelectedDefault.models, ['gpt-default']);
});

test('keeps Gemini and OpenAI provider drafts independent and defaults Gemini base URL', () => {
  const settings = {
    ...getDefaultTranslationSettings(),
    defaultModel: 'gemini-2.5-flash',
    geminiApiKeyConfigured: true,
    geminiBaseUrl: '',
    geminiDefaultModel: 'gemini-2.5-flash',
    geminiModels: ['gemini-2.5-flash'],
    models: ['gemini-2.5-flash'],
    openAiApiKeyConfigured: false,
    openAiBaseUrl: 'https://api.openai.example/v1',
    openAiDefaultModel: 'gpt-5.5',
    openAiModels: ['gpt-5.5'],
    provider: 'gemini' as const,
  };

  assert.deepEqual(toTranslationSettingsDraft(settings), {
    apiKey: '',
    baseUrl: defaultGeminiBaseUrl,
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash'],
    provider: 'gemini',
    targetLang: 'ZH',
  });
  assert.deepEqual(getProviderTranslationDraft(settings, 'openai'), {
    apiKey: '',
    baseUrl: 'https://api.openai.example/v1',
    defaultModel: 'gpt-5.5',
    models: ['gpt-5.5'],
    targetLang: 'ZH',
  });
  assert.equal(isProviderApiKeyConfigured(settings, 'gemini'), true);
  assert.equal(isProviderApiKeyConfigured(settings, 'openai'), false);
});
