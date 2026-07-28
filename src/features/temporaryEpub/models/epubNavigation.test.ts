import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';

import {readBrowserEpubNavigationEntries} from './epubNavigation';

test('preserves nested EPUB 2 NCX entries and same-document fragments', async () => {
  const zip = new JSZip();
  zip.file('OEBPS/toc.ncx', `<?xml version="1.0"?>
    <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/">
      <navMap>
        <navPoint id="volume">
          <navLabel><text>Volume One</text></navLabel>
          <content src="text/combined.xhtml"/>
          <navPoint id="first">
            <navLabel><text>First Chapter</text></navLabel>
            <content src="text/combined.xhtml#part-1"/>
          </navPoint>
          <navPoint id="second">
            <navLabel><text>Second Chapter</text></navLabel>
            <content src="text/combined.xhtml#part-2"/>
          </navPoint>
        </navPoint>
      </navMap>
    </ncx>`);

  const entries = await readBrowserEpubNavigationEntries({
    manifestItems: [{
      href: 'toc.ncx',
      id: 'ncx',
      mediaType: 'application/x-dtbncx+xml',
      properties: [],
    }],
    opfPath: 'OEBPS/content.opf',
    spine: {toc: 'ncx'},
    zip,
  });

  assert.deepEqual(entries, [
    {
      fragment: undefined,
      isMajorTitle: true,
      majorTitle: undefined,
      path: 'OEBPS/text/combined.xhtml',
      title: 'Volume One',
    },
    {
      fragment: 'part-1',
      isMajorTitle: undefined,
      majorTitle: 'Volume One',
      path: 'OEBPS/text/combined.xhtml',
      title: 'First Chapter',
    },
    {
      fragment: 'part-2',
      isMajorTitle: undefined,
      majorTitle: 'Volume One',
      path: 'OEBPS/text/combined.xhtml',
      title: 'Second Chapter',
    },
  ]);
});
