import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getDefaultTranslationSettings,
  getDefaultTranslationSettingsDraft,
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
