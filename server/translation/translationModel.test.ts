import assert from 'node:assert/strict';
import test from 'node:test';

import {parseTranslationModel} from './translationModel.js';

test('preserves plain and provider-qualified model names without specifying effort', () => {
  for (const model of ['gpt-5.5', 'provider/model:version']) {
    assert.deepEqual(parseTranslationModel(` ${model} `), {model});
  }
});

test('parses explicit reasoning efforts including none', () => {
  for (const effort of ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']) {
    assert.deepEqual(parseTranslationModel(` gpt-5.5 @ ${effort} `), {
      model: 'gpt-5.5',
      reasoning: {effort},
    });
  }
});

test('rejects missing names, missing efforts, unknown efforts, and repeated suffixes', () => {
  for (const value of ['', ' ', '@high', ' @high', 'gpt-5.5@', 'gpt-5.5@ ', 'gpt-5.5@fast', 'gpt-5.5@low@high']) {
    assert.equal(parseTranslationModel(value), null, value);
  }
});
