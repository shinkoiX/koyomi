import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getDefaultTranslationSettingsDraft,
  removeTranslationDraftModel,
  updateTranslationDraftModel,
} from './translationSettingsDraft';

test('maintains an explicit default while editing translation models', () => {
  const initialDraft = getDefaultTranslationSettingsDraft();
  const withEmptyModel = {
    ...initialDraft,
    models: [...initialDraft.models, ''],
  };

  assert.deepEqual(withEmptyModel.models, ['gpt-5.5', '']);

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
