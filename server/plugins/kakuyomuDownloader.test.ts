import assert from 'node:assert/strict';
import test from 'node:test';

import {downloadKakuyomuChapters, downloadKakuyomuWork} from './kakuyomu/kakuyomuDownloader.js';

test('groups flat Kakuyomu table of contents into parent ranges of fifty chapters', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = async (request) => {
      const requestUrl = request instanceof Request ? request.url : String(request);

      if (requestUrl === 'https://kakuyomu.jp/works/16816452219814553126') {
        return new Response(createFlatKakuyomuWorkHtml(51), {
          headers: {'Content-Type': 'text/html'},
          status: 200,
        });
      }

      const episodeId = requestUrl.match(/\/episodes\/episode-(\d+)$/)?.[1];

      if (episodeId) {
        return new Response(`
          <html>
            <body>
              <h1 class="widget-episodeTitle">Episode ${episodeId}</h1>
              <div class="widget-episodeBody"><p>Episode ${episodeId} body.</p></div>
            </body>
          </html>
        `, {
          headers: {'Content-Type': 'text/html'},
          status: 200,
        });
      }

      throw new Error(`Unexpected fetch URL: ${requestUrl}`);
    };

    const book = await downloadKakuyomuWork('https://kakuyomu.jp/works/16816452219814553126', {
      concurrency: 1,
      delayMs: 0,
    });

    assert.equal(book.sections.length, 2);
    assert.equal(book.sections[0]?.title, '1~50');
    assert.equal(book.sections[0]?.chapters.length, 50);
    assert.equal(book.sections[1]?.title, '51~51');
    assert.equal(book.sections[1]?.chapters.length, 1);
    assert.equal(book.chapters[49]?.sectionTitle, '1~50');
    assert.equal(book.chapters[50]?.sectionTitle, '51~51');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('explains restricted Kakuyomu episode pages without downloadable text', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = async () => new Response(`
      <html>
        <body>
          <h1 class="widget-episodeTitle">Paid Episode</h1>
          <p>This episode requires access.</p>
        </body>
      </html>
    `, {
      headers: {'Content-Type': 'text/html'},
      status: 200,
    });

    await assert.rejects(
      () => downloadKakuyomuChapters([
        {
          id: '1681809308146441086',
          index: 1,
          publishedAt: '2026-06-08T00:00:00Z',
          sectionChapterIndex: 1,
          sectionIndex: 1,
          sectionTitle: 'Restricted',
          title: 'Paid Episode',
          url: 'https://kakuyomu.jp/works/16818093078134217580/episodes/1681809308146441086',
        },
      ], {
        concurrency: 1,
        delayMs: 0,
      }),
      /Kakuyomu did not expose downloadable text for this episode.*paid, member-only, deleted, or otherwise restricted episode.*1681809308146441086/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function createFlatKakuyomuWorkHtml(episodeCount: number) {
  const episodeEntries = Object.fromEntries(Array.from({length: episodeCount}, (_, index) => {
    const episodeNumber = index + 1;

    return [
      `Episode:episode-${episodeNumber}`,
      {
        __typename: 'Episode',
        id: `episode-${episodeNumber}`,
        publishedAt: `2026-06-${String(Math.min(episodeNumber, 28)).padStart(2, '0')}T00:00:00Z`,
        title: `Episode ${episodeNumber}`,
      },
    ];
  }));

  return `
    <html>
      <head>
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
          props: {
            pageProps: {
              __APOLLO_STATE__: {
                ...episodeEntries,
                'TableOfContentsChapter:': {
                  __typename: 'TableOfContentsChapter',
                  chapter: null,
                  episodeUnions: Array.from({length: episodeCount}, (_, index) => ({
                    __ref: `Episode:episode-${index + 1}`,
                  })),
                  id: '',
                },
                'User:flat-author': {
                  __typename: 'User',
                  activityName: 'Flat Author',
                  id: 'flat-author',
                },
                'Work:16816452219814553126': {
                  __typename: 'Work',
                  author: {__ref: 'User:flat-author'},
                  id: '16816452219814553126',
                  introduction: 'Flat description.',
                  lastEpisodePublishedAt: '2026-06-28T00:00:00Z',
                  publishedAt: '2026-06-01T00:00:00Z',
                  tableOfContentsV2: [{__ref: 'TableOfContentsChapter:'}],
                  title: 'Flat Kakuyomu Title',
                },
              },
            },
          },
        })}</script>
      </head>
      <body></body>
    </html>
  `;
}
