import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';

import {readEpubReaderDocument} from '../epub/epubChapterReader.js';
import {readEpubSeries} from '../epub/epubSeries.js';
import {resolveTextTargets} from './resolveNavigation.js';

test('EPUB sidecar fragments address paragraphs inside a merged native chapter', async () => {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>');
  zip.file('content.opf', `<package><metadata/><manifest>
    <item id="toc" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/>
    <item id="one" href="Text/one.xhtml" media-type="application/xhtml+xml"/>
    <item id="two" href="Text/two.xhtml" media-type="application/xhtml+xml"/>
    </manifest><spine><itemref idref="one"/><itemref idref="two"/></spine></package>`);
  zip.file('nav.xhtml', '<nav epub:type="toc"><ol><li><a href="Text/one.xhtml">One</a></li></ol></nav>');
  zip.file('Text/one.xhtml', '<html><body><p>First</p><p>Second</p></body></html>');
  zip.file('Text/two.xhtml', '<html><body><p>Next</p><p id="scene">Last</p></body></html>');
  const {chapters} = await readEpubReaderDocument('book', zip, 'Title', 'revision');
  const entries = [
    {title: 'New part', start: {href: 'Text/two.xhtml'}},
    {title: 'Scene', start: {href: 'Text/two.xhtml#scene'}},
  ];
  assert.deepEqual(resolveTextTargets(chapters, entries, []), [
    {chapterId: 'one', title: 'New part', index: 2},
    {chapterId: 'one', title: 'Scene', index: 3},
  ]);
  assert.throws(() => resolveTextTargets(chapters, entries.reverse(), []));
  assert.equal(chapters.length, 1);
  assert.equal(chapters[0].paragraphs.length, 4);
});

test('MOBI and AZW3 address original spine positions even with skipped sections', () => {
  const chapters = [{id: 'mobi-chapter-7', order: 1, sourceSpine: 3, paragraphs: ['A', 'B'], title: 'One'}];
  const entries = [{title: 'Chapter', start: {spine: 3, paragraph: 2}}];
  assert.equal(resolveTextTargets(chapters, entries, [])[0].index, 1);
  assert.throws(() => resolveTextTargets(chapters, [{title: 'Invalid', start: {spine: 3, paragraph: 3}}], []));
});

test('embedded EPUB series order comes from the collection refinement or Calibre', () => {
  const epub = readEpubSeries({meta: [
    {property: 'belongs-to-collection', id: 'name', '#text': 'Examples'},
    {property: 'group-position', refines: '#name', '#text': 2},
  ]});
  const calibre = readEpubSeries({meta: [
    {name: 'calibre:series', content: 'Examples'}, {name: 'calibre:series_index', content: '2'},
  ]});
  assert.equal(epub?.position, 2);
  assert.deepEqual(epub, calibre);
});
