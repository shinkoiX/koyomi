import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getShelfIdFromReadingSettingsTarget,
  readingSettingsGlobalTargetId,
  toReadingSettingsShelfTargetId,
} from './readingSettingsTarget';

test('maps reading settings targets without coupling views to shelf route syntax', () => {
  assert.equal(getShelfIdFromReadingSettingsTarget(readingSettingsGlobalTargetId), null);
  assert.equal(
    getShelfIdFromReadingSettingsTarget(toReadingSettingsShelfTargetId('shelf/1')),
    'shelf/1',
  );
});
