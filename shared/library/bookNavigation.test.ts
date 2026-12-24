import assert from 'node:assert/strict';
import test from 'node:test';
import {selectSeries, seriesDirection} from './bookNavigation.js';

test('series keeps all items in reading order and locates the current volume', () => {
  const items = Array.from({length: 7}, (_, index) => ({id: String(index + 1)}));
  assert.deepEqual(selectSeries(items, '3'), {items, currentIndex: 2});
  assert.equal(selectSeries(items, '7')?.currentIndex, 6);
  assert.equal(selectSeries(items, '1')?.currentIndex, 0);
  assert.equal(selectSeries(items.slice(0, 1), '1'), undefined);
  assert.equal(selectSeries(items, 'absent'), undefined);
});

test('only switches within a series animate, using reading order in both directions', () => {
  const items = ['zero', 'half', 'bonus'].map((id) => ({id}));
  const previous = selectSeries(items, 'half');
  assert.equal(seriesDirection(undefined, 'half'), 0);
  assert.equal(seriesDirection(previous, 'half'), 0);
  assert.equal(seriesDirection(previous, 'unrelated'), 0);
  assert.equal(seriesDirection(previous, 'zero'), -1);
  assert.equal(seriesDirection(previous, 'bonus'), 1);
});
