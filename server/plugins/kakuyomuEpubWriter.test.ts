import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

import {writeKakuyomuEpubFile} from './kakuyomu/kakuyomuEpubWriter.js';
import type {KakuyomuDownloadedBook} from './kakuyomu/kakuyomuDownloaderTypes.js';

test('writes root-level Kakuyomu TOC entries when the work has no parent chapters', async () => {
  const tempDirectoryPath = await mkdtemp(path.join(os.tmpdir(), 'koyomi-kakuyomu-epub-test-'));
  const outputPath = path.join(tempDirectoryPath, 'book.epub');

  try {
    const book: KakuyomuDownloadedBook = {
      chapters: [
        {
          bodyXhtml: '<p>First body.</p>',
          id: 'episode-1',
          index: 1,
          publishedAt: '2026-06-08T00:00:00Z',
          sectionChapterIndex: 1,
          sectionIndex: 1,
          sectionTitle: '',
          title: 'Episode One',
          url: 'https://kakuyomu.jp/works/work-1/episodes/episode-1',
        },
        {
          bodyXhtml: '<p>Second body.</p>',
          id: 'episode-2',
          index: 2,
          publishedAt: '2026-06-09T00:00:00Z',
          sectionChapterIndex: 2,
          sectionIndex: 1,
          sectionTitle: '',
          title: 'Episode Two',
          url: 'https://kakuyomu.jp/works/work-1/episodes/episode-2',
        },
      ],
      meta: {
        author: 'Author',
        description: 'Description',
        language: 'ja',
        serialURL: 'https://kakuyomu.jp/works/work-1',
        startedAt: '2026-06-08T00:00:00Z',
        title: 'Work Title',
        updatedAt: '2026-06-09T00:00:00Z',
        workId: 'work-1',
      },
      sections: [
        {
          chapters: [
            {
              id: 'episode-1',
              index: 1,
              publishedAt: '2026-06-08T00:00:00Z',
              sectionChapterIndex: 1,
              sectionIndex: 1,
              sectionTitle: '',
              title: 'Episode One',
              url: 'https://kakuyomu.jp/works/work-1/episodes/episode-1',
            },
            {
              id: 'episode-2',
              index: 2,
              publishedAt: '2026-06-09T00:00:00Z',
              sectionChapterIndex: 2,
              sectionIndex: 1,
              sectionTitle: '',
              title: 'Episode Two',
              url: 'https://kakuyomu.jp/works/work-1/episodes/episode-2',
            },
          ],
          hasParentChapter: false,
          id: 'section-1',
          title: '',
        },
      ],
    };

    await writeKakuyomuEpubFile(book, outputPath);

    const zip = await JSZip.loadAsync(await readFile(outputPath));
    const tocNcx = await zip.file('OEBPS/toc.ncx')?.async('string');
    const tocXhtml = await zip.file('OEBPS/text/toc.xhtml')?.async('string');

    assert.ok(tocNcx);
    assert.ok(tocXhtml);
    assert.match(tocNcx, /id="nav-chapter-1"/);
    assert.match(tocNcx, /id="nav-chapter-2"/);
    assert.doesNotMatch(tocNcx, /id="nav-section-1"/);
    assert.doesNotMatch(tocXhtml, /<h2>/);
    assert.match(tocXhtml, /Episode One/);
    assert.match(tocXhtml, /Episode Two/);
  } finally {
    await rm(tempDirectoryPath, {force: true, recursive: true});
  }
});
