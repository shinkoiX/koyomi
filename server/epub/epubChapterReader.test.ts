import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';

import {readEpubChapters, readEpubChapterStructure} from './epubChapterReader.js';

test('splits multiple NCX fragment entries in one spine document into chapters', async () => {
  const zip = new JSZip();

  zip.file('META-INF/container.xml', `
    <container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles>
        <rootfile full-path="content.opf" media-type="application/oebps-package+xml"/>
      </rootfiles>
    </container>
  `);
  zip.file('content.opf', `
    <package xmlns="http://www.idpf.org/2007/opf" version="2.0">
      <manifest>
        <item id="content" href="content.xhtml" media-type="application/xhtml+xml"/>
        <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
      </manifest>
      <spine toc="ncx">
        <itemref idref="content"/>
      </spine>
    </package>
  `);
  zip.file('toc.ncx', `
    <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/">
      <navMap>
        <navPoint>
          <navLabel><text>Overview</text></navLabel>
          <content src="content.xhtml#body-start"/>
        </navPoint>
        <navPoint>
          <navLabel><text>First Section</text></navLabel>
          <content src="content.xhtml#first"/>
        </navPoint>
        <navPoint>
          <navLabel><text>Second Section</text></navLabel>
          <content src="content.xhtml#second"/>
        </navPoint>
      </navMap>
    </ncx>
  `);
  zip.file('content.xhtml', `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <body id="body-start">
        <p>Overview text.</p>
        <p id="first">First Section</p>
        <p>
          <a href="#second">Next section</a>
          <a href="#second-note">Second section note</a>
          First section body.
        </p>
        <p id="second">Second Section</p>
        <p id="second-note">Second section body.</p>
      </body>
    </html>
  `);

  const chapters = await readEpubChapters('book-1', zip, 'Fragment Book', 'revision-1');
  const structure = await readEpubChapterStructure('book-1', zip, 'Fragment Book', 'revision-1');
  assert.deepEqual(
    structure.map(({id, title, order, sourceSpans}) => ({id, title, order, sourceSpans})),
    chapters.map(({id, title, order, sourceSpans}) => ({id, title, order, sourceSpans})),
  );

  assert.deepEqual(
    chapters.map(({id, title}) => ({id, title})),
    [
      {id: 'content#body-start', title: 'Overview'},
      {id: 'content#first', title: 'First Section'},
      {id: 'content#second', title: 'Second Section'},
    ],
  );
  assert.match(chapters[0]?.paragraphs.join(' ') ?? '', /Overview text/);
  assert.doesNotMatch(chapters[0]?.paragraphs.join(' ') ?? '', /First Section/);
  assert.match(chapters[1]?.paragraphs.join(' ') ?? '', /First section body/);
  assert.doesNotMatch(chapters[1]?.paragraphs.join(' ') ?? '', /Second section body/);
  assert.match(chapters[2]?.paragraphs.join(' ') ?? '', /Second section body/);
  assert.match(
    chapters[1]?.paragraphs.join(' ') ?? '',
    /data-reader-target-chapter="content#second" data-reader-target-fragment="second"/,
  );
  assert.match(
    chapters[1]?.paragraphs.join(' ') ?? '',
    /data-reader-target-chapter="content#second" data-reader-target-fragment="second-note"/,
  );
});
