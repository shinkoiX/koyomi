import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('preserves ruby markup in reader paragraphs', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {listCatalogBooks} = await import('../books/catalogBookRepository.js');
      const {getBookChapters, getReaderBook, getReaderBookChapters, getReaderResource} = await import('./epubReaderService.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {scanShelf} = await import('../scanning/shelfScanner.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'uploads');
      const epubPath = path.join(uploadsDirectoryPath, 'bungaku-shojo.epub');

      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});
      await writeEpub(epubPath, {
        files: {
          'nav.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <nav epub:type="toc">
                  <ol>
                    <li><a href="chapter-1.xhtml">第一章</a></li>
                  </ol>
                </nav>
                <nav epub:type="landmarks">
                  <ol>
                    <li><a epub:type="cover" href="front.xhtml">Cover</a></li>
                    <li><a epub:type="text" href="chapter-1.xhtml">Start</a></li>
                  </ol>
                </nav>
              </body>
            </html>
          `,
          'chapter-1.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head>
                <title>第一章</title>
              </head>
              <body>
                <p><ruby>恥<rt>はじ</rt></ruby> の多い <ruby>生<rt>しょう</rt></ruby><ruby>涯<rt>がい</rt></ruby>を送ってきました。<script>alert('x')</script></p>
              </body>
            </html>
          `,
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
            <metadata>
              <dc:title>文学少女</dc:title>
            </metadata>
            <manifest>
              <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
            </manifest>
            <spine>
              <itemref idref="chapter-1"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Ruby ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(shelf);

      const book = listCatalogBooks()[0];
      assert.ok(book);

      const readerBook = await getReaderBook(book.id);
      assert.ok(readerBook);
      assert.equal(readerBook.chapterParagraphs.length, 1);
      assert.match(readerBook.chapterParagraphs[0], /<ruby[^>]*>恥<rt[^>]*>はじ<\/rt><\/ruby>/);
      assert.match(readerBook.chapterParagraphs[0], /<ruby[^>]*>生<rt[^>]*>しょう<\/rt><\/ruby><ruby[^>]*>涯<rt[^>]*>がい<\/rt><\/ruby>/);
      assert.doesNotMatch(readerBook.chapterParagraphs[0], /script/i);

      const mergedUploadsDirectoryPath = path.join(tempDirectoryPath, 'uploads');
      const mergedEpubPath = path.join(mergedUploadsDirectoryPath, 'merged-spine.epub');

      await writeEpub(mergedEpubPath, {
        files: {
          'chapter-1a.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>Book Title</title></head>
              <body><p>First chapter opening.</p></body>
            </html>
          `,
          'chapter-1b.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>Book Title</title></head>
              <body><p><img class="gaiji" src="images/scene-1.jpeg" alt="Scene 1"/></p><p>First chapter continuation.</p></body>
            </html>
          `,
          'chapter-2.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>Book Title</title></head>
              <body><p>Second chapter opening.</p></body>
            </html>
          `,
          'images/scene-1.jpeg': Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
          'toc.ncx': `
            <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/">
              <navMap>
                <navPoint id="nav-1">
                  <navLabel><text>Chapter One</text></navLabel>
                  <content src="chapter-1a.xhtml"/>
                </navPoint>
                <navPoint id="nav-2">
                  <navLabel><text>Chapter Two</text></navLabel>
                  <content src="chapter-2.xhtml"/>
                </navPoint>
              </navMap>
            </ncx>
          `,
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="2.0">
            <metadata>
              <dc:title>Merge Test</dc:title>
            </metadata>
            <manifest>
              <item id="chapter-1a" href="chapter-1a.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-1b" href="chapter-1b.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-2" href="chapter-2.xhtml" media-type="application/xhtml+xml"/>
              <item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
            </manifest>
            <spine toc="toc">
              <itemref idref="chapter-1a"/>
              <itemref idref="chapter-1b"/>
              <itemref idref="chapter-2"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const mergedShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Merge ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(mergedShelf);

      const mergedBook = listCatalogBooks().find((entry) => entry.title === 'Merge Test');
      assert.ok(mergedBook);

      const mergedReaderBook = await getReaderBook(mergedBook.id);
      assert.ok(mergedReaderBook);
      assert.equal(mergedReaderBook.chapters.length, 2);
      assert.deepEqual(
        mergedReaderBook.chapters.map((chapter) => chapter.title),
        ['Chapter One', 'Chapter Two'],
      );
      const mergedBookChapters = await getBookChapters(mergedBook.id);
      assert.ok(mergedBookChapters);
      assert.equal(mergedBookChapters.bookId, mergedBook.id);
      assert.deepEqual(mergedBookChapters.chapters, mergedReaderBook.chapters);
      assert.equal(mergedReaderBook.chapterParagraphs.length, 3);
      assert.match(mergedReaderBook.chapterParagraphs[1], /<img src="\/api\/books\/.+\/resource\?path=images%2Fscene-1\.jpeg&amp;v=[^"]+" alt="Scene 1" class="reader-image-inline[^"]*"[^>]*\/>/);
      assert.match(mergedReaderBook.chapterParagraphs[0], /First chapter opening/);
      assert.match(mergedReaderBook.chapterParagraphs[2], /First chapter continuation/);

      const imageResource = await getReaderResource(mergedBook.id, 'images/scene-1.jpeg');
      assert.equal(imageResource.contentType, 'image/jpeg');
      assert.ok(imageResource.contentVersion.length > 0);
      assert.deepEqual(imageResource.buffer, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));

      const nestedNavEpubPath = path.join(mergedUploadsDirectoryPath, 'nested-nav.epub');

      await writeEpub(nestedNavEpubPath, {
        files: {
          'nav.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <nav epub:type="toc">
                  <ol>
                    <li>
                      <a href="part-1.xhtml">Part One</a>
                      <ol>
                        <li><a href="chapter-1.xhtml">Chapter One</a></li>
                        <li><a href="chapter-2.xhtml">Chapter Two</a></li>
                      </ol>
                    </li>
                    <li>
                      <a href="part-2.xhtml">Part Two</a>
                      <ol>
                        <li><a href="chapter-3.xhtml">Chapter Three</a></li>
                      </ol>
                    </li>
                  </ol>
                </nav>
              </body>
            </html>
          `,
          'chapter-1.xhtml': '<html><body><p>First nested nav chapter.</p></body></html>',
          'chapter-2.xhtml': '<html><body><p>Second nested nav chapter.</p></body></html>',
          'chapter-3.xhtml': '<html><body><p>Third nested nav chapter.</p></body></html>',
          'part-1.xhtml': '<html><body><p>Part one opening.</p></body></html>',
          'part-2.xhtml': '<html><body><p>Part two opening.</p></body></html>',
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
            <metadata>
              <dc:title>Nested Nav Book</dc:title>
            </metadata>
            <manifest>
              <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
              <item id="part-1" href="part-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-2" href="chapter-2.xhtml" media-type="application/xhtml+xml"/>
              <item id="part-2" href="part-2.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-3" href="chapter-3.xhtml" media-type="application/xhtml+xml"/>
            </manifest>
            <spine>
              <itemref idref="part-1"/>
              <itemref idref="chapter-1"/>
              <itemref idref="chapter-2"/>
              <itemref idref="part-2"/>
              <itemref idref="chapter-3"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const nestedNavShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Nested Nav ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(nestedNavShelf);

      const nestedNavBook = listCatalogBooks().find((entry) => entry.title === 'Nested Nav Book');
      assert.ok(nestedNavBook);

      const nestedNavReaderBook = await getReaderBook(nestedNavBook.id);
      assert.ok(nestedNavReaderBook);
      assert.deepEqual(
        nestedNavReaderBook.chapters.map((chapter) => ({
          majorTitle: chapter.majorTitle,
          title: chapter.title,
        })),
        [
          {majorTitle: 'Part One', title: 'Chapter One'},
          {majorTitle: 'Part One', title: 'Chapter Two'},
          {majorTitle: 'Part Two', title: 'Chapter Three'},
        ],
      );

      const nestedNavBookChapters = await getBookChapters(nestedNavBook.id);
      assert.ok(nestedNavBookChapters);
      assert.deepEqual(nestedNavBookChapters.chapters, nestedNavReaderBook.chapters);

      const nestedNcxEpubPath = path.join(mergedUploadsDirectoryPath, 'nested-ncx.epub');

      await writeEpub(nestedNcxEpubPath, {
        files: {
          'chapter-1.xhtml': '<html><body><p>First nested ncx chapter.</p></body></html>',
          'chapter-2.xhtml': '<html><body><p>Second nested ncx chapter.</p></body></html>',
          'toc.ncx': `
            <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/">
              <navMap>
                <navPoint id="part-1">
                  <navLabel><text>Volume One</text></navLabel>
                  <content src="part-1.xhtml"/>
                  <navPoint id="chapter-1">
                    <navLabel><text>Chapter One</text></navLabel>
                    <content src="chapter-1.xhtml"/>
                  </navPoint>
                  <navPoint id="chapter-2">
                    <navLabel><text>Chapter Two</text></navLabel>
                    <content src="chapter-2.xhtml"/>
                  </navPoint>
                </navPoint>
              </navMap>
            </ncx>
          `,
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="2.0">
            <metadata>
              <dc:title>Nested NCX Book</dc:title>
            </metadata>
            <manifest>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-2" href="chapter-2.xhtml" media-type="application/xhtml+xml"/>
              <item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
            </manifest>
            <spine toc="toc">
              <itemref idref="chapter-1"/>
              <itemref idref="chapter-2"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const nestedNcxShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Nested NCX ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(nestedNcxShelf);

      const nestedNcxBook = listCatalogBooks().find((entry) => entry.title === 'Nested NCX Book');
      assert.ok(nestedNcxBook);

      const nestedNcxReaderBook = await getReaderBook(nestedNcxBook.id);
      assert.ok(nestedNcxReaderBook);
      assert.deepEqual(
        nestedNcxReaderBook.chapters.map((chapter) => ({
          majorTitle: chapter.majorTitle,
          title: chapter.title,
        })),
        [
          {majorTitle: 'Volume One', title: 'Chapter One'},
          {majorTitle: 'Volume One', title: 'Chapter Two'},
        ],
      );

      const frontMatterEpubPath = path.join(mergedUploadsDirectoryPath, 'front-matter.epub');

      await writeEpub(frontMatterEpubPath, {
        files: {
          'front.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>Book Title</title></head>
              <body><p>Cover page.</p><p>Usage notes.</p></body>
            </html>
          `,
          'chapter-1.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>Book Title</title></head>
              <body><p>Chapter starts here.</p></body>
            </html>
          `,
          'toc.ncx': `
            <ncx xmlns="http://www.daisy.org/z3986/2005/ncx/">
              <navMap>
                <navPoint id="nav-1">
                  <navLabel><text>Chapter One</text></navLabel>
                  <content src="chapter-1.xhtml"/>
                </navPoint>
              </navMap>
            </ncx>
          `,
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="2.0">
            <metadata>
              <dc:title>Front Matter Book</dc:title>
            </metadata>
            <manifest>
              <item id="front" href="front.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
            </manifest>
            <spine toc="toc">
              <itemref idref="front"/>
              <itemref idref="chapter-1"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const frontMatterShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Front Matter ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(frontMatterShelf);

      const frontMatterBook = listCatalogBooks().find((entry) => entry.title === 'Front Matter Book');
      assert.ok(frontMatterBook);

      const frontMatterReaderBook = await getReaderBook(frontMatterBook.id);
      assert.ok(frontMatterReaderBook);
      assert.equal(frontMatterReaderBook.chapters.length, 2);
      assert.deepEqual(
        frontMatterReaderBook.chapters.map((chapter) => chapter.title),
        ['Front Matter Book', 'Chapter One'],
      );
      assert.match(frontMatterReaderBook.chapterParagraphs[0], /Cover page/);
      assert.match(frontMatterReaderBook.chapterParagraphs[1], /Usage notes/);

      const linkedNotesEpubPath = path.join(mergedUploadsDirectoryPath, 'linked-notes.epub');

      await writeEpub(linkedNotesEpubPath, {
        files: {
          'nav.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <nav epub:type="toc">
                  <ol>
                    <li><a href="chapter-1.xhtml">Chapter One</a></li>
                    <li><a href="chapter-2.xhtml">Chapter Two</a></li>
                    <li><a href="chapter-3.xhtml">Chapter Three</a></li>
                    <li><a href="chapter-4.xhtml">A ruby title――</a></li>
                  </ol>
                </nav>
                <nav epub:type="landmarks">
                  <ol>
                    <li><a href="chapter-1.xhtml#note-1">Note</a></li>
                  </ol>
                </nav>
              </body>
            </html>
          `,
          'chapter-1.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <p><a href="#note-1">Jump to note</a></p>
                <p><a href="chapter-2.xhtml#part-2">Jump to next chapter</a></p>
                <p id="note-1">Footnote text.</p>
              </body>
            </html>
          `,
          'chapter-2.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <h2 id="part-2">Part Two</h2>
                <p>Second chapter text.</p>
              </body>
            </html>
          `,
          'chapter-3.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <p id="part-3"><a href="nav.xhtml">Chapter Three</a></p>
                <p>Third chapter text.</p>
              </body>
            </html>
          `,
          'chapter-4.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <p id="part-4"><a href="nav.xhtml">A <ruby>ruby<rt>annotation</rt></ruby> title.</a></p>
                <p>Fourth chapter text.</p>
              </body>
            </html>
          `,
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
            <metadata>
              <dc:title>Linked Notes Book</dc:title>
            </metadata>
            <manifest>
              <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-2" href="chapter-2.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-3" href="chapter-3.xhtml" media-type="application/xhtml+xml"/>
              <item id="chapter-4" href="chapter-4.xhtml" media-type="application/xhtml+xml"/>
            </manifest>
            <spine>
              <itemref idref="chapter-1"/>
              <itemref idref="chapter-2"/>
              <itemref idref="chapter-3"/>
              <itemref idref="chapter-4"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const linkedNotesShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Links ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(linkedNotesShelf);

      const linkedNotesBook = listCatalogBooks().find((entry) => entry.title === 'Linked Notes Book');
      assert.ok(linkedNotesBook);

      const linkedNotesReaderBook = await getReaderBook(linkedNotesBook.id);
      assert.ok(linkedNotesReaderBook);
      assert.deepEqual(
        linkedNotesReaderBook.chapters.map((chapter) => chapter.title),
        ['Chapter One', 'Chapter Two', 'Chapter Three', 'A ruby title――'],
      );
      assert.match(
        linkedNotesReaderBook.chapterParagraphs[0],
        /<a href="#note-1" class="reader-link" data-reader-target-chapter="chapter-1" data-reader-target-fragment="note-1">(?:<span[^>]*>)?Jump to note(?:<\/span>)?<\/a>/,
      );
      assert.match(
        linkedNotesReaderBook.chapterParagraphs[1],
        /<a href="#part-2" class="reader-link" data-reader-target-chapter="chapter-2" data-reader-target-fragment="part-2">(?:<span[^>]*>)?Jump to next chapter(?:<\/span>)?<\/a>/,
      );
      assert.match(
        linkedNotesReaderBook.chapterParagraphs[2],
        /<span id="note-1" class="reader-anchor-target"><\/span>Footnote text\./,
      );

      const linkedNotesSecondChapter = await getReaderBook(linkedNotesBook.id, 'chapter-2');
      assert.ok(linkedNotesSecondChapter);
      assert.match(
        linkedNotesSecondChapter.chapterParagraphs[0],
        /^<span class="reader-heading-source" data-reader-heading-level="2">/,
      );
      assert.match(
        linkedNotesSecondChapter.chapterParagraphs[0],
        /<span id="part-2" class="reader-anchor-target"><\/span>(?:<span[^>]*>)?Part Two/,
      );

      const linkedNotesThirdChapter = await getReaderBook(linkedNotesBook.id, 'chapter-3');
      assert.ok(linkedNotesThirdChapter);
      assert.match(
        linkedNotesThirdChapter.chapterParagraphs[0],
        /^<span class="reader-heading-source" data-reader-heading-level="2">/,
      );
      assert.match(
        linkedNotesThirdChapter.chapterParagraphs[0],
        /<span id="part-3" class="reader-anchor-target"><\/span>(?:<span[^>]*>)?Chapter Three/,
      );

      const linkedNotesFourthChapter = await getReaderBook(linkedNotesBook.id, 'chapter-4');
      assert.ok(linkedNotesFourthChapter);
      assert.match(
        linkedNotesFourthChapter.chapterParagraphs[0],
        /^<span class="reader-heading-source" data-reader-heading-level="2">/,
      );
      assert.match(
        linkedNotesFourthChapter.chapterParagraphs[0],
        /<ruby[^>]*>ruby<rt[^>]*>annotation<\/rt><\/ruby> title\./,
      );

      const linkedNotesBatch = await getReaderBookChapters(linkedNotesBook.id, [
        'chapter-2',
        'missing-chapter',
        'chapter-4',
      ]);
      assert.ok(linkedNotesBatch);
      assert.deepEqual(
        linkedNotesBatch.chapterContents.map((chapter) => chapter.chapterId),
        ['chapter-2', 'chapter-4'],
      );
      assert.equal(linkedNotesBatch.chapterContents[0]?.chapterTitle, 'Chapter Two');
      assert.equal(linkedNotesBatch.chapterContents[1]?.chapterTitle, 'A ruby title――');

      const fullPageImageEpubPath = path.join(mergedUploadsDirectoryPath, 'full-page-images.epub');

      await writeEpub(fullPageImageEpubPath, {
        files: {
          'nav.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <nav epub:type="toc">
                  <ol>
                    <li><a href="chapter-1.xhtml">Illustration Page</a></li>
                  </ol>
                </nav>
              </body>
            </html>
          `,
          'chapter-1.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>Illustration Page</title></head>
              <body><p><img class="calibre3" src="images/cover.jpeg" alt="Cover"/></p></body>
            </html>
          `,
          'images/cover.jpeg': Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
            <metadata>
              <dc:title>Image Book</dc:title>
            </metadata>
            <manifest>
              <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="cover" href="images/cover.jpeg" media-type="image/jpeg"/>
            </manifest>
            <spine>
              <itemref idref="chapter-1"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const fullPageImageShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader Image ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(fullPageImageShelf);

      const fullPageImageBook = listCatalogBooks().find((entry) => entry.title === 'Image Book');
      assert.ok(fullPageImageBook);

      const fullPageImageReaderBook = await getReaderBook(fullPageImageBook.id);
      assert.ok(fullPageImageReaderBook);
      assert.equal(fullPageImageReaderBook.chapterParagraphs.length, 1);
      assert.match(
        fullPageImageReaderBook.chapterParagraphs[0],
        /<img src="\/api\/books\/.+\/resource\?path=images%2Fcover\.jpeg&amp;v=[^"]+" alt="Cover" class="reader-image-block[^"]*"[^>]*\/>/,
      );

      const svgWrappedImageEpubPath = path.join(mergedUploadsDirectoryPath, 'svg-images.epub');

      await writeEpub(svgWrappedImageEpubPath, {
        files: {
          'nav.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <nav epub:type="toc">
                  <ol>
                    <li><a href="chapter-1.xhtml">第一章</a></li>
                  </ol>
                </nav>
              </body>
            </html>
          `,
          'front.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <body>
                <div class="main">
                  <svg xmlns="http://www.w3.org/2000/svg" version="1.1" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%" viewBox="0 0 1200 1800">
                    <image width="1200" height="1800" xlink:href="images/front.jpg" />
                  </svg>
                </div>
              </body>
            </html>
          `,
          'chapter-1.xhtml': `
            <html xmlns="http://www.w3.org/1999/xhtml">
              <head><title>第一章</title></head>
              <body><p>Chapter starts here.</p></body>
            </html>
          `,
          'images/front.jpg': Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
        },
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
            <metadata>
              <dc:title>SVG Front Matter Book</dc:title>
            </metadata>
            <manifest>
              <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
              <item id="front" href="front.xhtml" media-type="application/xhtml+xml" properties="svg"/>
              <item id="chapter-1" href="chapter-1.xhtml" media-type="application/xhtml+xml"/>
              <item id="front-image" href="images/front.jpg" media-type="image/jpeg"/>
            </manifest>
            <spine>
              <itemref idref="front"/>
              <itemref idref="chapter-1"/>
            </spine>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const svgWrappedImageShelf = createShelf({
        bookType: 'NovelPublished',
        name: `Reader SVG ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      await scanShelf(svgWrappedImageShelf);

      const svgWrappedImageBook = listCatalogBooks().find((entry) => entry.title === 'SVG Front Matter Book');
      assert.ok(svgWrappedImageBook);

      const svgWrappedImageReaderBook = await getReaderBook(svgWrappedImageBook.id);
      assert.ok(svgWrappedImageReaderBook);
      assert.equal(svgWrappedImageReaderBook.chapters.length, 2);
      assert.deepEqual(
        svgWrappedImageReaderBook.chapters.map((chapter) => chapter.title),
        ['SVG Front Matter Book', '第一章'],
      );
      assert.equal(svgWrappedImageReaderBook.chapterParagraphs.length, 1);
      assert.match(
        svgWrappedImageReaderBook.chapterParagraphs[0],
        /<img src="\/api\/books\/.+\/resource\?path=images%2Ffront\.jpg&amp;v=[^"]+" alt="" width="1200" height="1800" class="reader-image-block[^"]*"[^>]*\/>/,
      );
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-reader-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

async function writeEpub(
  epubPath: string,
  input: {
    opfPath: string;
    opf: string;
    files: Record<string, string | Buffer>;
  },
) {
  const zip = new JSZip();

  zip.file(
    'META-INF/container.xml',
    `
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="${input.opfPath}" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>
    `,
  );
  zip.file(input.opfPath, input.opf);

  for (const [filePath, fileContents] of Object.entries(input.files)) {
    zip.file(filePath, fileContents);
  }

  await fs.promises.writeFile(epubPath, await zip.generateAsync({type: 'nodebuffer'}));
}
