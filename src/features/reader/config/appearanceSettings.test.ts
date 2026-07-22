import assert from 'node:assert/strict';
import test from 'node:test';

import {
  normalizeReaderAppearanceSettings,
  readerAppearanceRanges,
  readerAppearanceSettingsDefaults,
} from '@/features/reader/config/appearanceSettings';

test('uses zero as the default and minimum paragraph spacing', () => {
  assert.equal(readerAppearanceSettingsDefaults.paragraphSpacing, 0);
  assert.equal(readerAppearanceRanges.paragraphSpacing.min, 0);
  assert.equal(normalizeReaderAppearanceSettings({paragraphSpacing: 0}).paragraphSpacing, 0);
});
