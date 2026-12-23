import assert from 'node:assert/strict';
import test from 'node:test';
import {afterCurrent} from './bookNavigation.js';

test('rotates siblings after the current volume without changing canonical reading order', () => {
  const volumes = Array.from({length: 7}, (_, index) => ({id: String(index + 1)}));
  assert.deepEqual(afterCurrent(volumes, '3').map((v) => v.id), ['4', '5', '6', '7', '1', '2']);
  assert.equal(afterCurrent(volumes, '7')[0].id, '1');
  assert.equal(afterCurrent(volumes, '1')[0].id, '2');
  assert.equal(volumes[0].id, '1');
  assert.deepEqual(afterCurrent(volumes.slice(0, 1), '1'), []);
  assert.deepEqual(afterCurrent(volumes, 'absent'), []);
});
