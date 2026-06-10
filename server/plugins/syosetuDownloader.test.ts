import assert from 'node:assert/strict';
import test from 'node:test';

import {downloadSyosetuChapters, downloadSyosetuWork, fetchSyosetuWorkData} from './syosetu/syosetuDownloader.js';
import {parseSyosetuWorkUrl} from './syosetu/syosetuUrl.js';

test('parses Syosetu work URLs from work, catalog page, and episode URLs', () => {
  assert.deepEqual(parseSyosetuWorkUrl('https://ncode.syosetu.com/n8810eu/'), {
    externalId: 'n8810eu',
    externalUrl: 'https://ncode.syosetu.com/n8810eu/',
  });
  assert.deepEqual(parseSyosetuWorkUrl('https://ncode.syosetu.com/n8810eu/?p=12'), {
    externalId: 'n8810eu',
    externalUrl: 'https://ncode.syosetu.com/n8810eu/',
  });
  assert.deepEqual(parseSyosetuWorkUrl('https://ncode.syosetu.com/N8810EU/1189/'), {
    externalId: 'n8810eu',
    externalUrl: 'https://ncode.syosetu.com/n8810eu/',
  });
  assert.equal(parseSyosetuWorkUrl('https://example.test/n8810eu/'), null);
});

test('fetches a multi-page Syosetu catalog and groups chapters by fifty', async () => {
  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];

  try {
    globalThis.fetch = async (request) => {
      const requestUrl = request instanceof Request ? request.url : String(request);
      requestedUrls.push(requestUrl);

      if (requestUrl === 'https://ncode.syosetu.com/n8810eu/') {
        return new Response(createSyosetuCatalogPage(1, 1, 50, 2), {
          headers: {'Content-Type': 'text/html'},
          status: 200,
        });
      }

      if (requestUrl === 'https://ncode.syosetu.com/n8810eu/?p=2') {
        return new Response(createSyosetuCatalogPage(2, 51, 51, 2), {
          headers: {'Content-Type': 'text/html'},
          status: 200,
        });
      }

      const episodeId = requestUrl.match(/\/n8810eu\/(\d+)\//)?.[1];

      if (episodeId) {
        return new Response(createSyosetuEpisodePage(episodeId, `Downloaded body ${episodeId}.`), {
          headers: {'Content-Type': 'text/html'},
          status: 200,
        });
      }

      throw new Error(`Unexpected fetch URL: ${requestUrl}`);
    };

    const book = await downloadSyosetuWork('https://ncode.syosetu.com/n8810eu/?p=2', {
      concurrency: 1,
      delayMs: 0,
    });

    assert.deepEqual(requestedUrls.slice(0, 2), [
      'https://ncode.syosetu.com/n8810eu/',
      'https://ncode.syosetu.com/n8810eu/?p=2',
    ]);
    assert.equal(book.meta.title, 'Syosetu Work');
    assert.equal(book.meta.author, 'Syosetu Author');
    assert.equal(book.meta.updatedAt, '2026-06-08T12:00:00');
    assert.equal(book.sections.length, 2);
    assert.equal(book.sections[0]?.title, '1~50');
    assert.equal(book.sections[1]?.title, '51~51');
    assert.equal(book.chapters.length, 51);
    assert.equal(book.chapters[50]?.sectionTitle, '51~51');
    assert.match(book.chapters[0]?.bodyXhtml ?? '', /Downloaded body 1/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checks Syosetu catalog without downloading chapter bodies', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = async (request) => {
      const requestUrl = request instanceof Request ? request.url : String(request);

      if (requestUrl === 'https://ncode.syosetu.com/n8810eu/') {
        return new Response(createSyosetuCatalogPage(1, 1, 2, 1), {
          headers: {'Content-Type': 'text/html'},
          status: 200,
        });
      }

      throw new Error(`Unexpected fetch URL: ${requestUrl}`);
    };

    const book = await fetchSyosetuWorkData('https://ncode.syosetu.com/n8810eu/1189/');

    assert.equal(book.sections[0]?.chapters.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('explains Syosetu episode pages without downloadable text', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = async () => new Response(`
      <html>
        <body>
          <h1 class="p-novel__title p-novel__title--rensai">Unavailable Episode</h1>
          <p>This episode is unavailable.</p>
        </body>
      </html>
    `, {
      headers: {'Content-Type': 'text/html'},
      status: 200,
    });

    await assert.rejects(
      () => downloadSyosetuChapters([
        {
          id: '1189',
          index: 1,
          publishedAt: '2026-06-08T12:00:00',
          sectionChapterIndex: 1,
          sectionIndex: 1,
          sectionTitle: '1~1',
          title: 'Unavailable Episode',
          url: 'https://ncode.syosetu.com/n8810eu/1189/',
        },
      ], {
        concurrency: 1,
        delayMs: 0,
      }),
      /Syosetu did not expose downloadable text for this episode.*deleted, private, restricted, or otherwise unavailable.*1189/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function createSyosetuCatalogPage(page: number, start: number, end: number, pageCount: number) {
  return `
    <html>
      <head>
        <title>Syosetu Work</title>
        <meta name="WWWC" content="2026/06/08 12:00">
      </head>
      <body>
        <h1 class="p-novel__title">Syosetu Work</h1>
        <div class="p-novel__author">作者：<a>Syosetu Author</a></div>
        <div class="p-novel__date-published">最新エピソード掲載日：2026/06/08</div>
        <div id="novel_ex">Syosetu description.</div>
        <div class="c-pager">
          ${Array.from({length: pageCount}, (_, index) => {
            const currentPage = index + 1;
            return currentPage === page
              ? `<span>${currentPage}</span>`
              : `<a href="/n8810eu/${currentPage === 1 ? '' : `?p=${currentPage}`}">${currentPage}</a>`;
          }).join('\n')}
        </div>
        <div class="p-eplist">
          ${Array.from({length: end - start + 1}, (_, index) => {
            const chapterId = start + index;
            return `
              <div class="p-eplist__sublist">
                <a href="/n8810eu/${chapterId}/" class="p-eplist__subtitle">Chapter ${chapterId}</a>
                <div class="p-eplist__update">2026/06/08 12:00</div>
              </div>
            `;
          }).join('\n')}
        </div>
      </body>
    </html>
  `;
}

function createSyosetuEpisodePage(episodeId: string, body: string) {
  return `
    <html>
      <body>
        <h1 class="p-novel__title p-novel__title--rensai">Chapter ${episodeId}</h1>
        <div class="p-novel__body">
          <div class="js-novel-text p-novel__text">
            <p>${body}</p>
          </div>
        </div>
      </body>
    </html>
  `;
}
