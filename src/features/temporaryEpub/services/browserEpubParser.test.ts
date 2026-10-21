import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';
import {readEpubReaderDocument} from '../../../../server/epub/epubChapterReader.js';

import {parseBrowserEpub} from './browserEpubParser';

test('matches library CSS filtering for imported book styles without a browser CSS parser', async () => {
  const zip = await JSZip.loadAsync(await (await createEpubFile({chapters: [{
    href: 'text/chapter.xhtml',
    markup: '<html><head><link rel="stylesheet" href="../styles/main.css"/></head><body><p class="indent">Text</p></body></html>',
  }]})).arrayBuffer());
  zip.file('OEBPS/styles/main.css', '@import "glyph.css"; .indent{margin:0 5pt}');
  zip.file('OEBPS/styles/glyph.css', '.indent{text-indent:2em}');
  const bytes = await zip.generateAsync({type: 'uint8array'});
  const temporary = await parseBrowserEpub({
    documentId: 'book-1', file: new File([bytes], 'book.epub'), createObjectUrl: () => 'memory:cover',
  });
  const library = await readEpubReaderDocument('book-1', zip, 'Book', '1');
  assert.equal(temporary.document.bookStylesheet, library.bookStylesheet);
  assert.match(library.bookStylesheet, /text-indent: 2em/);
  assert.doesNotMatch(library.bookStylesheet, /margin-top|5pt/);
});

test('parses metadata, navigation, chapters, cover images, and chapter links in browser memory', async () => {
  const file = await createEpubFile({
    chapters: [
      {
        href: 'text/chapter-1.xhtml',
        markup: `<?xml version="1.0"?>
          <html xmlns="http://www.w3.org/1999/xhtml"><head><title>Fallback title</title></head>
          <body><h1>Chapter One</h1><p>Hello <a href="chapter-2.xhtml#ending">next</a>.</p>
          <p><img src="../images/cover.jpg" alt="Cover inline" /></p></body></html>`,
      },
      {
        href: 'text/chapter-2.xhtml',
        markup: `<?xml version="1.0"?>
          <html xmlns="http://www.w3.org/1999/xhtml"><body>
          <h1 id="ending">Chapter Two</h1><p>Goodbye.</p></body></html>`,
      },
    ],
  });
  const urls: Array<{mediaType: string; url: string}> = [];
  const phases: string[] = [];
  const session = await parseBrowserEpub({
    createObjectUrl: (_content, mediaType) => {
      const url = `memory:image-${urls.length}`;
      urls.push({mediaType, url});
      return url;
    },
    documentId: 'document-1',
    file,
    onPhase: (phase) => phases.push(phase),
  });

  assert.equal(session.descriptor.title, 'Browser Book');
  assert.equal(session.descriptor.author, 'Local Author');
  assert.equal(session.descriptor.cover, 'memory:image-0');
  assert.deepEqual(phases, ['reading', 'parsing', 'resources']);
  assert.equal(urls[0]?.mediaType, 'image/jpeg');
  assert.deepEqual(session.document.chapters.map((chapter) => chapter.title), [
    'Chapter One',
    'Chapter Two',
  ]);
  assert.match(session.document.chapters[0].paragraphs.join(''), /src="memory:image-0"/);
  assert.match(
    session.document.chapters[0].paragraphs.join(''),
    /data-reader-target-chapter="chapter-2"/,
  );
  assert.match(
    session.document.chapters[1].paragraphs.join(''),
    /id="ending" class="reader-anchor-target"/,
  );
});

test('rejects damaged EPUBs and EPUBs without readable chapters', async () => {
  await assert.rejects(
    parseBrowserEpub({
      documentId: 'damaged',
      file: new File([new Uint8Array([1, 2, 3])], 'damaged.epub'),
    }),
  );

  const file = await createEpubFile({chapters: []});
  await assert.rejects(
    parseBrowserEpub({documentId: 'empty', file}),
    /does not contain readable chapters/,
  );
});

test('splits nested table-of-contents fragments in one spine document into chapters', async () => {
  const file = await createEpubFile({
    chapters: [{
      href: 'text/combined.xhtml',
      markup: `<?xml version="1.0"?>
        <html xmlns="http://www.w3.org/1999/xhtml"><body>
          <p>Front matter.</p>
          <h1 id="part-1">First heading</h1>
          <p><a href="#part-2">First chapter text.</a></p>
          <h1 id="part-2">Second heading</h1>
          <p>Second chapter text.</p>
        </body></html>`,
    }],
    navigationMarkup: `
      <li><a href="text/combined.xhtml">Volume One</a><ol>
        <li><a href="text/combined.xhtml#part-1">First Chapter</a></li>
        <li><a href="text/combined.xhtml#part-2">Second Chapter</a></li>
      </ol></li>`,
  });
  const session = await parseBrowserEpub({
    createObjectUrl: () => 'memory:cover',
    documentId: 'fragmented',
    file,
  });

  assert.deepEqual(
    session.document.chapters.map(({id, majorTitle, title}) => ({id, majorTitle, title})),
    [
      {id: 'front-matter', majorTitle: undefined, title: 'Browser Book'},
      {id: 'chapter-1#part-1', majorTitle: 'Volume One', title: 'First Chapter'},
      {id: 'chapter-1#part-2', majorTitle: 'Volume One', title: 'Second Chapter'},
    ],
  );
  assert.match(session.document.chapters[0].paragraphs.join(''), /Front matter/);
  assert.match(session.document.chapters[1].paragraphs.join(''), /First chapter text/);
  assert.doesNotMatch(session.document.chapters[1].paragraphs.join(''), /Second chapter text/);
  assert.match(
    session.document.chapters[1].paragraphs.join(''),
    /data-reader-target-chapter="chapter-1#part-2"/,
  );
  assert.match(session.document.chapters[2].paragraphs.join(''), /Second chapter text/);
});

async function createEpubFile(input: {
  chapters: Array<{href: string; markup: string}>;
  navigationMarkup?: string;
}) {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
    <container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
    </container>`);
  zip.file('OEBPS/images/cover.jpg', new Uint8Array([255, 216, 255, 217]));
  zip.file('OEBPS/nav.xhtml', `<?xml version="1.0"?>
    <html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
      <body><nav epub:type="toc"><ol>
        ${input.navigationMarkup ?? input.chapters.map((chapter, index) =>
    `<li><a href="${chapter.href}">Chapter ${index === 0 ? 'One' : 'Two'}</a></li>`).join('')}
      </ol></nav></body>
    </html>`);
  zip.file('OEBPS/content.opf', `<?xml version="1.0"?>
    <package xmlns="http://www.idpf.org/2007/opf" version="3.0">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:title>Browser Book</dc:title><dc:creator>Local Author</dc:creator>
      </metadata>
      <manifest>
        <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
        <item id="cover" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>
        ${input.chapters.map((chapter, index) =>
    `<item id="chapter-${index + 1}" href="${chapter.href}" media-type="application/xhtml+xml"/>`).join('')}
      </manifest>
      <spine>
        ${input.chapters.map((_chapter, index) => `<itemref idref="chapter-${index + 1}"/>`).join('')}
      </spine>
    </package>`);

  for (const chapter of input.chapters) {
    zip.file(`OEBPS/${chapter.href}`, chapter.markup);
  }

  return new File([await zip.generateAsync({type: 'uint8array'})], 'browser-book.epub', {
    type: 'application/epub+zip',
  });
}
