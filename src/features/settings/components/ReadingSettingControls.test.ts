import assert from 'node:assert/strict';
import test from 'node:test';

import {getSteppedSettingValue} from './ReadingSettingControls';

test('steps decimal reading settings without floating point drift', () => {
  assert.equal(getSteppedSettingValue(1.3, 0.1, 1.3, 2.2, 1), 1.4);
  assert.equal(getSteppedSettingValue(0.01, 0.01, 0, 0.12, -1), 0);
  assert.equal(getSteppedSettingValue(2.2, 0.1, 1.3, 2.2, 1), 2.2);
});
