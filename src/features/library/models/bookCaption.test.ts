import assert from 'node:assert/strict';
import test from 'node:test';

import {getBookCaption} from './bookCaption';

test('puts the series title above volume zero for a number-only file', () => {
  const source = {title: '第00巻', volume: {number: 0}};
  const caption = getBookCaption({...source, seriesTitle: 'Series', detail: '152 pages'});
  assert.equal(caption.heading, 'Series');
  assert.equal(caption.subtitle, 'Vol. 0');
  assert.equal(caption.detail, '152 pages');
  assert.equal(getBookCaption({...source, compact: true}).heading, 'Vol. 0');
});

test('joins a fractional volume and distinct subtitle on the same line under the title', () => {
  const title = 'Long book name '.repeat(12);
  const source = {title, volume: {number: 2.5, title, subtitle: 'Interlude'}};
  assert.deepEqual(getBookCaption({...source, seriesTitle: 'Series', detail: '152 pages'}), {
    heading: title, subtitle: 'Vol. 2.5 · Interlude',
  });
  assert.deepEqual(getBookCaption({...source, compact: true}), {heading: 'Vol. 2.5', subtitle: 'Interlude', detail: undefined});
  assert.deepEqual(getBookCaption(source), {heading: 'Vol. 2.5', subtitle: title, detail: undefined});
});

test('avoids duplicated names and preserves unnumbered extras', () => {
  const source = {title: 'Spring', volume: {number: 1, title: 'Spring', subtitle: 'Spring'}};
  assert.equal(getBookCaption({...source, seriesTitle: 'Series'}).heading, 'Series');
  assert.equal(getBookCaption({...source, seriesTitle: 'Spring'}).subtitle, 'Vol. 1');
  assert.deepEqual(getBookCaption({title: 'Extra', seriesTitle: 'Series'}), {heading: 'Extra', detail: undefined});
});
