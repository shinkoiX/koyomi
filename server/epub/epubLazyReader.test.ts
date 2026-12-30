import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';
import sharp from 'sharp';

import {readEpubReaderDocument} from './epubChapterReader.js';
import {openLazyEpubReaderDocument} from './epubLazyReader.js';

async function createIllustratedEpubZip() {
  const png1 = await sharp({
    create: {background: {alpha: 1, b: 10, g: 20, r: 30}, channels: 4, height: 120, width: 200},
  }).png().toBuffer();
  const png2 = await sharp({
    create: {background: {alpha: 1, b: 40, g: 50, r: 60}, channels: 4, height: 180, width: 240},
  }).png().toBuffer();

  const zip = new JSZip();
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles>
        <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
      </rootfiles>
    </container>`);
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?>
    <package xmlns="http://www.idpf.org/2007/opf" version="3.0">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Lazy Test</dc:title></metadata>
      <manifest>
        <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
        <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
        <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
        <item id="img1" href="img1.png" media-type="image/png"/>
        <item id="img2" href="img2.png" media-type="image/png"/>
      </manifest>
      <spine>
        <itemref idref="ch1"/>
        <itemref idref="ch2"/>
      </spine>
    </package>`);
  zip.file('OEBPS/nav.xhtml', `<?xml version="1.0" encoding="utf-8"?>
    <html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
      <body>
        <nav epub:type="toc"><ol>
          <li><a href="ch1.xhtml">Chapter One</a></li>
          <li><a href="ch2.xhtml">Chapter Two</a></li>
        </ol></nav>
      </body>
    </html>`);
  zip.file('OEBPS/ch1.xhtml', `<?xml version="1.0" encoding="utf-8"?>
    <html xmlns="http://www.w3.org/1999/xhtml">
      <body><h1>Chapter One</h1><p>First text <a href="ch2.xhtml">next</a></p><p><img src="img1.png" alt="one"/></p></body>
    </html>`);
  zip.file('OEBPS/ch2.xhtml', `<?xml version="1.0" encoding="utf-8"?>
    <html xmlns="http://www.w3.org/1999/xhtml">
      <body><h1>Chapter Two</h1><p>Second text</p><p><img src="img2.png" alt="two"/></p></body>
    </html>`);
  zip.file('OEBPS/img1.png', png1);
  zip.file('OEBPS/img2.png', png2);
  return zip;
}

test('openLazyEpubReaderDocument matches eager rendering and only probes images for requested chapters', async () => {
  const zip = await createIllustratedEpubZip();
  const eager = await readEpubReaderDocument('book-lazy', zip, 'Lazy Test', 'v1');

  const probedImages: string[] = [];
  const originalFile = zip.file.bind(zip);
  const trackedZip = new Proxy(zip, {
    get(target, prop, receiver) {
      if (prop === 'file') {
        return (filePath: string) => {
          if (typeof filePath === 'string' && filePath.endsWith('.png')) {
            probedImages.push(filePath);
          }
          return originalFile(filePath);
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

  const lazy = await openLazyEpubReaderDocument('book-lazy', trackedZip, 'Lazy Test', 'v1');
  assert.equal(lazy.bookStylesheet, eager.bookStylesheet);
  assert.deepEqual(probedImages, []);

  const chapter1 = await lazy.resolveChapter('ch1');
  assert.deepEqual(chapter1.paragraphs, eager.chapters[0].paragraphs);
  assert.deepEqual(probedImages, ['OEBPS/img1.png']);

  const chapter2 = await lazy.resolveChapter('ch2');
  assert.deepEqual(chapter2.paragraphs, eager.chapters[1].paragraphs);
  assert.deepEqual(probedImages, ['OEBPS/img1.png', 'OEBPS/img2.png']);
});
