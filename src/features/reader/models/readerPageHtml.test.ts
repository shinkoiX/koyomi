import assert from 'node:assert/strict';
import test from 'node:test';

import {readerAppearanceSettingsDefaults} from '@/features/reader/config/appearanceSettings';
import {
  buildReaderPageChapterHtml,
  hasStableBlockImageDimensions,
  isStandaloneBlockImageParagraph,
} from './readerPageHtml';

test('marks a standalone block image for stable illustration pagination', () => {
  const html = buildReaderPageChapterHtml(
    'horizontal',
    'Chapter 1',
    [
      '<span class="reader-heading-source" data-reader-heading-level="2">Chapter 1</span>',
      '<span class="reader-anchor-target"></span><img src="illustration.jpeg" width="320" height="180" class="reader-image-block" />',
    ],
    readerAppearanceSettingsDefaults,
  );

  assert.match(
    html,
    /<p data-reader-paragraph-index="1" class="reader-paragraph reader-illustration-block reader-illustration-measurable" style="[^"]*margin-bottom:0[^"]*margin-left:0[^"]*margin-right:0[^"]*margin-top:0[^"]*">/,
  );
});

test('paginates an image-only chapter heading as a measurable illustration', () => {
  const html = buildReaderPageChapterHtml(
    'horizontal',
    'Chapter 3',
    [
      '<span class="reader-heading-source" data-reader-heading-level="1"><span id="toc-004" class="reader-anchor-target"></span><img src="title.jpeg" width="267" height="2048" class="reader-image-block" /></span>',
      'Text after the title illustration.',
    ],
    readerAppearanceSettingsDefaults,
  );

  assert.doesNotMatch(html, /<h2/);
  assert.match(
    html,
    /^<p data-reader-paragraph-index="0" class="reader-paragraph reader-illustration-block reader-illustration-measurable" style="[^"]*"><span id="toc-004" class="reader-anchor-target"><\/span><img /,
  );
});

test('does not isolate inline images or block images with caption text', () => {
  assert.equal(
    isStandaloneBlockImageParagraph('<img src="glyph.gif" class="reader-image-inline" />'),
    false,
  );
  assert.equal(
    isStandaloneBlockImageParagraph('<img src="scene.jpeg" class="reader-image-block" />Caption'),
    false,
  );
  assert.equal(
    isStandaloneBlockImageParagraph('<img src="scene.jpeg" class="reader-image-block" />&nbsp;'),
    true,
  );
  assert.equal(
    hasStableBlockImageDimensions('<img src="scene.jpeg" width="320" height="180" class="reader-image-block" />'),
    true,
  );
  assert.equal(
    hasStableBlockImageDimensions('<img src="scene.jpeg" class="reader-image-block" />'),
    false,
  );
});

test('recognizes a run of dimensioned block images as measurable illustration content', () => {
  const paragraph = [
    '<img src="scene-1.jpeg" width="320" height="180" class="reader-image-block" />',
    '<br />',
    '<img src="scene-2.jpeg" width="640" height="480" class="reader-image-block" />',
  ].join('');

  assert.equal(isStandaloneBlockImageParagraph(paragraph), true);
  assert.equal(hasStableBlockImageDimensions(paragraph), true);
});
