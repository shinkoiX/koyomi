import assert from 'node:assert/strict';
import test from 'node:test';
import {volumeBatch} from './volumeCompletion';

test('batch labels use the original volume numbers and include the target', () => {
  const items = ['第０１巻', '第02巻', '第03巻', '第04巻', '第05巻', '第06巻']
    .map((title, index) => ({title, id: String(index), volume: {number: index + 1}, isCompleted: index === 0}));
  assert.equal(volumeBatch(items, '0'), null);
  assert.deepEqual(volumeBatch(items, '4'), {count: 5, range: '1–5', canClear: true, canMark: true});
  assert.equal(volumeBatch(items.slice(2), '4')?.range, '3–5');
  assert.equal(volumeBatch(items.slice(2), '4')?.canClear, false);
});

test('volume zero and half volumes count as real members of a batch', () => {
  const volumes = [0, 0.5, 1, 1.5, 2].map((number) => ({id: String(number), volume: {number}}));
  assert.equal(volumeBatch(volumes, '1.5')?.range, '0–1.5');
  assert.equal(volumeBatch(volumes, '2')?.count, 5);
});

test('gaps and special volumes use a count instead of suggesting a continuous range', () => {
  const items = ['Volume 1', 'Volume 3', 'Special'].map((title, i) => ({title, id: title, volume: {number: [1, 3, undefined][i]}, isCompleted: true}));
  assert.deepEqual(volumeBatch(items, 'Volume 3'), {count: 2, range: null, canClear: true, canMark: false});
  assert.equal(volumeBatch(items, 'Special')?.range, null);
});
