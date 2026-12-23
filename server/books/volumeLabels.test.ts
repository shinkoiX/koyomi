import assert from 'node:assert/strict';
import test from 'node:test';

import {compareVolumeTitles, volumeInfo} from './volumeLabels.js';

test('the volume marker takes priority over digits in long titles and retains a distinct subtitle', () => {
  const title = 'Route 86 and the Sea 第０．５巻 Low Tide';
  assert.deepEqual(volumeInfo({title}), {number: 0.5, title: 'Route 86 and the Sea', subtitle: 'Low Tide'});
  assert.deepEqual(volumeInfo({title: 'Route 86 Vol. 0'}), {number: 0, title: 'Route 86'});
  assert.deepEqual(volumeInfo({title: 'Journey #04（4）'}), {number: 4, title: 'Journey'});
  assert.equal(volumeInfo({title: 'The Year 1984'}), undefined);
});

test('preserves named extras and explicit zero or fractional overrides', () => {
  assert.deepEqual(volumeInfo({title: 'Garden: Special', seriesName: 'Garden'}), {subtitle: 'Special'});
  assert.deepEqual(volumeInfo({title: 'Garden', seriesName: 'Garden', position: 0}), {number: 0, title: 'Garden'});
  assert.deepEqual(volumeInfo({title: 'Night', fileTitle: 'Garden Vol 2.5', position: 0.5}), {
    number: 0.5, title: 'Night', subtitle: 'Night',
  });
  assert.equal(volumeInfo({title: 'New chapter', fileTitle: '第10.5巻'})?.number, 10.5);
  assert.equal(volumeInfo({title: 'Garden Vol. 8 上'})?.subtitle, '上');
});

test('catalog ordering compares numeric positions before the displayed volume suffix', () => {
  const items = [1.5, 10, 0.5, 0, 1, 2].map((n) => {
    const title = 'Garden 第' + n + '卷';
    return {title, volume: volumeInfo({title})};
  });
  assert.deepEqual(items.sort(compareVolumeTitles).map((book) => book.volume?.number), [0, 0.5, 1, 1.5, 2, 10]);
});
