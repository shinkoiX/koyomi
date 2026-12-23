import assert from 'node:assert/strict';
import test from 'node:test';
import {selectSeries} from './bookNavigation.js';

test('series keeps all items in reading order and locates the current volume', () => {
  const items = Array.from({length: 7}, (_, index) => ({id: String(index + 1)}));
  assert.deepEqual(selectSeries(items, '3'), {items, currentIndex: 2});
  assert.equal(selectSeries(items, '7')?.currentIndex, 6);
  assert.equal(selectSeries(items, '1')?.currentIndex, 0);
  assert.equal(selectSeries(items.slice(0, 1), '1'), undefined);
  assert.equal(selectSeries(items, 'absent'), undefined);
});
