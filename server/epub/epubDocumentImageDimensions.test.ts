import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';
import sharp from 'sharp';

import {createEpubDocumentImageDimensionResolver} from './epubDocumentImageDimensions.js';

test('adds intrinsic dimensions from a local EPUB image resource', async () => {
  const zip = new JSZip();
  zip.file('images/illustration.png', await sharp({
    create: {
      background: {b: 255, g: 255, r: 255},
      channels: 3,
      height: 180,
      width: 320,
    },
  }).png().toBuffer());
  const resolveImageDimensions = createEpubDocumentImageDimensionResolver(zip);
  const resolvedMarkup = await resolveImageDimensions('text/chapter.xhtml', `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <body><p><img src="../images/illustration.png" class="fit"/></p></body>
    </html>
  `);

  assert.match(
    resolvedMarkup,
    /<img src="\.\.\/images\/illustration\.png" class="fit" width="320" height="180"\/>/,
  );
});
