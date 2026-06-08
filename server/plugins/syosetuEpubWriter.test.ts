import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

import type {SyosetuDownloadedBook} from './syosetu/syosetuDownloaderTypes.js';
import {writeSyosetuEpubFile} from './syosetu/syosetuEpubWriter.js';

test('writes Syosetu manifest, serial metadata, and grouped TOC entries', async () => {
  const tempDirectoryPath = await mkdtemp(path.join(os.tmpdir(), 'koyomi-syosetu-epub-test-'));
  const outputPath = path.join(tempDirectoryPath, 'book.epub');

  try {
    const book: SyosetuDownloadedBook = {
      chapters: [
        {
          bodyXhtml: '<p>First body.</p>',
          id: '1',
          index: 1,
          publishedAt: '2026-06-08T12:00:00+09:00',
          sectionChapterIndex: 1,
          sectionIndex: 1,
          sectionTitle: '1~2',
          title: 'Chapter One',
          url: 'https://ncode.syosetu.com/n8810eu/1/',
        },
        {
          bodyXhtml: '<p>Second body.</p>',
          id: '2',
          index: 2,
          publishedAt: '2026-06-09T12:00:00+09:00',
          sectionChapterIndex: 2,
          sectionIndex: 1,
          sectionTitle: '1~2',
          title: 'Chapter Two',
          url: 'https://ncode.syosetu.com/n8810eu/2/',
        },
      ],
      meta: {
        author: 'Author',
        description: 'Description',
        language: 'ja',
        ncode: 'n8810eu',
        serialURL: 'https://ncode.syosetu.com/n8810eu/',
        startedAt: '2026-06-08T00:00:00+09:00',
        title: 'Work Title',
        updatedAt: '2026-06-09T12:00:00+09:00',
      },
      sections: [
        {
          chapters: [
            {
              id: '1',
              index: 1,
              publishedAt: '2026-06-08T12:00:00+09:00',
              sectionChapterIndex: 1,
              sectionIndex: 1,
              sectionTitle: '1~2',
              title: 'Chapter One',
              url: 'https://ncode.syosetu.com/n8810eu/1/',
            },
            {
              id: '2',
              index: 2,
              publishedAt: '2026-06-09T12:00:00+09:00',
              sectionChapterIndex: 2,
              sectionIndex: 1,
              sectionTitle: '1~2',
              title: 'Chapter Two',
              url: 'https://ncode.syosetu.com/n8810eu/2/',
            },
          ],
          hasParentChapter: true,
          id: 'section-1',
          title: '1~2',
        },
      ],
    };

    await writeSyosetuEpubFile(book, outputPath);

    const zip = await JSZip.loadAsync(await readFile(outputPath));
    const opf = await zip.file('OEBPS/content.opf')?.async('string');
    const manifest = JSON.parse(await zip.file('OEBPS/koyomi-syosetu.json')?.async('string') ?? '{}') as {
      meta: {ncode: string; serialURL: string};
      sections: Array<{title: string}>;
    };
    const tocNcx = await zip.file('OEBPS/toc.ncx')?.async('string');

    assert.match(opf ?? '', /syosetu:n8810eu/);
    assert.match(opf ?? '', /https:\/\/ncode\.syosetu\.com\/n8810eu\//);
    assert.equal(manifest.meta.ncode, 'n8810eu');
    assert.equal(manifest.meta.serialURL, 'https://ncode.syosetu.com/n8810eu/');
    assert.equal(manifest.sections[0]?.title, '1~2');
    assert.match(tocNcx ?? '', /id="nav-section-1"/);
  } finally {
    await rm(tempDirectoryPath, {force: true, recursive: true});
  }
});
