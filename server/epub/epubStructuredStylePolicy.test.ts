import assert from 'node:assert/strict';
import test from 'node:test';

import {sanitizeStructuredEpubInlineStyle} from './epubStructuredStylePolicy.js';

test('keeps generic local typography without admitting layout or executable CSS', () => {
  const style = sanitizeStructuredEpubInlineStyle([
    'font-family: sans-serif-ja, sans-serif',
    'font-size: 1.25em',
    'font-weight: 700',
    '-webkit-text-emphasis-style: filled sesame',
    '-webkit-text-combine: horizontal',
    'color: red',
    'position: fixed',
    'animation: spin 1s infinite',
    'background: url(https://example.invalid/tracker.png)',
  ].join(';'));

  assert.equal(style, [
    'font-family: sans-serif-ja, sans-serif',
    'font-size: 1.25em',
    'font-weight: 700',
    'text-emphasis-style: filled sesame',
    'text-combine-upright: all',
  ].join('; '));
});

test('rejects resource and application-variable references inside allowed properties', () => {
  assert.equal(
    sanitizeStructuredEpubInlineStyle([
      'font-family: var(--app-font)',
      'font: 1em url(../font.woff2)',
      'text-shadow: var(--app-shadow)',
      'font-style: italic',
    ].join(';')),
    'font-style: italic',
  );
});
