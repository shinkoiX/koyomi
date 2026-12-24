import assert from 'node:assert/strict';
import test from 'node:test';
import {getReaderTextPalette} from './readerTextPalette';

test('reader swatches and stored text colors follow the background', () => {
  const dark = getReaderTextPalette({backgroundColor: 'dark', textColor: 'primary'});
  assert.equal(dark.selected.id, 'white');
  assert.deepEqual(dark.choices.map(({id}) => id), ['white', 'secondary', 'tertiary']);
  for (const backgroundColor of ['warm', 'light'] as const) {
    const light = getReaderTextPalette({backgroundColor, textColor: 'white'});
    assert.equal(light.selected.id, 'primary');
    assert.deepEqual(light.choices.map(({id}) => id), ['primary', 'secondary', 'tertiary']);
    for (const textColor of ['secondary', 'tertiary'] as const) {
      const day = getReaderTextPalette({backgroundColor, textColor}).selected;
      const night = getReaderTextPalette({backgroundColor: 'dark', textColor}).selected;
      assert.equal(day.id, textColor);
      assert.equal(night.id, textColor);
      assert.notEqual(day.color, night.color);
    }
  }
});
