import assert from 'node:assert/strict';
import test from 'node:test';

import {
  normalizeBookStyleDeclaration,
  sanitizeBookInlineStyle,
  sanitizeBookStyleDeclaration,
} from './epubBookStylePolicy.js';

const declaration = (property: string, value: string) => ({important: false, property, value});

test('keeps text presentation from the book', () => {
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('text-indent', '1em')), declaration('text-indent', '1em'));
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('text-align', 'center')), declaration('text-align', 'center'));
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('text-emphasis-style', 'sesame')), declaration('text-emphasis-style', 'sesame'));
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('font-size', '120%')), declaration('font-size', '120%'));
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('margin-top', '2em')), declaration('margin-top', '2em'));
});

test('leaves colors, direction, geometry, and absolute sizes to Koyomi', () => {
  for (const [property, value] of [
    ['color', 'red'],
    ['background-color', '#fff'],
    ['writing-mode', 'vertical-rl'],
    ['line-height', '1.8'],
    ['position', 'absolute'],
    ['font-size', '16px'],
    ['font-size', 'large'],
    ['height', '100vh'],
    ['margin-left', '20px'],
    ['display', 'flex'],
    ['font-family', 'serif'],
    ['background-image', 'url(a.png)'],
  ]) {
    assert.equal(sanitizeBookStyleDeclaration(declaration(property, value)), null, `${property}: ${value}`);
  }
});

test('treats zero lengths as relative', () => {
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('text-indent', '0px')), declaration('text-indent', '0px'));
  assert.deepEqual(sanitizeBookStyleDeclaration(declaration('margin-top', '0.5em')), declaration('margin-top', '0.5em'));
  assert.equal(sanitizeBookStyleDeclaration(declaration('margin-top', '0.5px')), null);
  assert.equal(sanitizeBookStyleDeclaration(declaration('padding', '0px 10px')), null);
});

test('keeps font families only when the book embeds them', () => {
  const embedded = new Set(['gaiji font']);
  assert.ok(sanitizeBookStyleDeclaration(declaration('font-family', '"Gaiji Font", serif'), embedded));
  assert.equal(sanitizeBookStyleDeclaration(declaration('font-family', 'serif'), embedded), null);
});

test('sanitizes inline style attributes and EPUB-prefixed properties', () => {
  assert.equal(
    sanitizeBookInlineStyle('-epub-text-combine: horizontal; color: red; text-indent: 1em !important'),
    'text-combine-upright: all; text-indent: 1em !important',
  );
});

test('normalizes EPUB declarations before shared stylesheet filtering', () => {
  assert.deepEqual(
    normalizeBookStyleDeclaration(declaration('-epub-text-combine', 'horizontal')),
    declaration('text-combine-upright', 'all'),
  );
  assert.equal(sanitizeBookInlineStyle('display:block;text-indent:1em', undefined, true), 'display: contents; text-indent: 1em');
  assert.equal(sanitizeBookInlineStyle('display:none', undefined, true), 'display: none');
});
