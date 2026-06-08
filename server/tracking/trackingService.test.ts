import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('registers and toggles Kakuyomu tracking subscriptions', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalFetch = globalThis.fetch;

    try {
      process.chdir(tempDirectoryPath);

      const {database} = await import('../database.js');
      const {parseKakuyomuWorkUrl} = await import('../plugins/kakuyomu/kakuyomuUrl.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {listNotifications} = await import('../notifications/notificationRepository.js');
      const {updatePluginSettings} = await import('../settings/pluginSettingsRepository.js');
      const {scanShelf} = await import('../scanning/shelfScanner.js');
      const {
        createTrackingSubscriptionDownloadJob,
        createTrackingSubscription,
        deleteTrackingSubscription,
        getTrackingSettings,
        getTrackingSubscriptionDownloadJob,
        listTrackingSubscriptions,
        runTrackingUpdateScan,
        updateTrackingSettings,
        updateTrackingSubscription,
      } = await import('./trackingService.js');

      assert.deepEqual(parseKakuyomuWorkUrl('https://kakuyomu.jp/works/16817330662422093388'), {
        externalId: '16817330662422093388',
        externalUrl: 'https://kakuyomu.jp/works/16817330662422093388',
      });
      assert.deepEqual(parseKakuyomuWorkUrl('https://kakuyomu.jp/works/16817330662422093388/episodes/16817330662453131147'), {
        externalId: '16817330662422093388',
        externalUrl: 'https://kakuyomu.jp/works/16817330662422093388',
      });
      assert.equal(parseKakuyomuWorkUrl('https://example.test/works/16817330662422093388'), null);

      updatePluginSettings({enabledPluginIds: ['kakuyomu']});

      const webUploadsDirectoryPath = path.join(tempDirectoryPath, 'web-uploads');
      const webEpubPath = path.join(webUploadsDirectoryPath, 'web.epub');
      await fs.promises.mkdir(webUploadsDirectoryPath, {recursive: true});
      await writeEpub(webEpubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:identifier>kakuyomu:16817330662422093388</dc:identifier>
              <dc:title>Scanned Kakuyomu Title</dc:title>
              <meta name="serialURL" content="https://kakuyomu.jp/works/16817330662422093388"/>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const webShelf = createShelf({
        bookType: 'NovelWeb',
        name: `Kakuyomu Web ${Date.now()}`,
        uploadsPath: './web-uploads',
        watchedPath: '',
      });

      await scanShelf(webShelf);

      const autoPayload = listTrackingSubscriptions('kakuyomu');
      assert.equal(autoPayload.subscriptions.length, 1);
      assert.equal(autoPayload.subscriptions[0]?.enabled, true);
      assert.equal(autoPayload.subscriptions[0]?.title, 'Scanned Kakuyomu Title');
      assert.equal(autoPayload.subscriptions[0]?.shelfId, webShelf.id);
      assert.ok(autoPayload.subscriptions[0]?.bookId);

      database.prepare('UPDATE books SET serial_url = ? WHERE id = ?').run('', autoPayload.subscriptions[0].bookId);
      database.prepare('DELETE FROM tracking_subscriptions WHERE plugin_id = ?').run('kakuyomu');

      await scanShelf(webShelf);

      const repairedPayload = listTrackingSubscriptions('kakuyomu');
      const repairedBook = database
        .prepare('SELECT serial_url FROM books WHERE id = ?')
        .get(autoPayload.subscriptions[0].bookId) as {serial_url: string};

      assert.equal(repairedPayload.subscriptions.length, 1);
      assert.equal(repairedPayload.subscriptions[0]?.externalId, '16817330662422093388');
      assert.equal(repairedBook.serial_url, 'https://kakuyomu.jp/works/16817330662422093388');

      const toggledSubscription = updateTrackingSubscription('kakuyomu', repairedPayload.subscriptions[0].id, {
        enabled: false,
      });

      assert.equal(toggledSubscription.enabled, false);
      assert.equal(listTrackingSubscriptions('kakuyomu').subscriptions[0]?.enabled, false);

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://kakuyomu.jp/works/16817330662422093389') {
          return new Response(createKakuyomuWorkHtml(), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://kakuyomu.jp/works/16817330662422093389/episodes/16817330662453131148') {
          return new Response(`
            <html>
              <body>
                <h1 class="widget-episodeTitle">Downloaded Chapter</h1>
                <div class="widget-episodeBody"><p>Downloaded body.</p></div>
              </body>
            </html>
          `, {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      const manualSubscription = await createTrackingSubscription('kakuyomu', {
        shelfId: webShelf.id,
        url: 'https://kakuyomu.jp/works/16817330662422093389/episodes/16817330662453131148',
      });
      const completedJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: manualSubscription.lastDownloadJobId,
        pluginId: 'kakuyomu',
      });
      const downloadedBook = database
        .prepare('SELECT id, serial_url FROM books WHERE serial_url = ?')
        .get('https://kakuyomu.jp/works/16817330662422093389') as {id: string; serial_url: string} | undefined;
      const completedManualSubscription = listTrackingSubscriptions('kakuyomu')
        .subscriptions.find((subscription) => subscription.externalId === '16817330662422093389');
      const downloadCompletedNotification = listNotifications()
        .find((notification) => notification.data.jobId === completedJob.id);

      assert.equal(manualSubscription.bookId, null);
      assert.equal(manualSubscription.enabled, true);
      assert.equal(manualSubscription.externalId, '16817330662422093389');
      assert.equal(manualSubscription.title, 'Manual Kakuyomu Title（作者）');
      assert.equal(manualSubscription.lastUpdateStatus, 'download-started');
      assert.ok(manualSubscription.lastDownloadJobId);
      assert.equal(completedJob.status, 'completed');
      assert.ok(completedJob.outputPath.endsWith('Downloaded Kakuyomu Title-16817330662422093389.epub'));
      assert.ok(fs.existsSync(completedJob.outputPath));
      assert.ok(downloadedBook);
      assert.equal(completedManualSubscription?.bookId, downloadedBook.id);
      assert.equal(completedManualSubscription?.lastUpdateStatus, 'checked');
      assert.notEqual(completedManualSubscription?.localUpdatedAt, '');
      assert.equal(downloadCompletedNotification?.title, 'Kakuyomu downloaded: Downloaded Kakuyomu Title');
      assert.equal(downloadCompletedNotification?.severity, 'success');

      assert.deepEqual(getTrackingSettings('kakuyomu'), {
        downloadConcurrency: 4,
        downloadIntervalMs: 0,
        updateIntervalMinutes: 60,
      });
      assert.deepEqual(updateTrackingSettings('kakuyomu', {
        downloadConcurrency: 2,
        downloadIntervalMs: 0,
        updateIntervalMinutes: 30,
      }), {
        downloadConcurrency: 2,
        downloadIntervalMs: 0,
        updateIntervalMinutes: 30,
      });

      const {downloadKakuyomuWork} = await import('../plugins/kakuyomu/kakuyomuDownloader.js');

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://kakuyomu.jp/works/16816452219814553126') {
          return new Response(createFlatKakuyomuWorkHtml(), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://kakuyomu.jp/works/16816452219814553126/episodes/16816452219814575257') {
          return new Response(`
            <html>
              <body>
                <h1 class="widget-episodeTitle">Flat Chapter</h1>
                <div class="widget-episodeBody"><p>Flat body.</p></div>
              </body>
            </html>
          `, {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      const flatDownloadedBook = await downloadKakuyomuWork('https://kakuyomu.jp/works/16816452219814553126', {
        concurrency: 1,
        delayMs: 0,
      });

      assert.equal(flatDownloadedBook.sections[0]?.id, 'section-1');
      assert.equal(flatDownloadedBook.sections[0]?.hasParentChapter, true);
      assert.equal(flatDownloadedBook.sections[0]?.title, '1~1');
      assert.equal(flatDownloadedBook.chapters[0]?.sectionTitle, '1~1');

      let oldChapterRequestCount = 0;
      let newChapterRequestCount = 0;

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://kakuyomu.jp/works/16817330662422093389') {
          return new Response(createUpdatedKakuyomuWorkHtml(), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://kakuyomu.jp/works/16817330662422093389/episodes/16817330662453131148') {
          oldChapterRequestCount += 1;
          throw new Error('Existing chapter should not be downloaded during incremental update.');
        }

        if (requestUrl === 'https://kakuyomu.jp/works/16817330662422093389/episodes/16817330662453131149') {
          newChapterRequestCount += 1;
          return new Response(`
            <html>
              <body>
                <h1 class="widget-episodeTitle">New Chapter</h1>
                <div class="widget-episodeBody"><p>New body.</p></div>
              </body>
            </html>
          `, {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      await runTrackingUpdateScan();

      const incrementalSubscription = listTrackingSubscriptions('kakuyomu')
        .subscriptions.find((subscription) => subscription.externalId === '16817330662422093389');
      assert.equal(incrementalSubscription?.pendingEpisodeCount, 1);
      assert.equal(incrementalSubscription?.lastUpdateStatus, 'download-started');
      assert.ok(incrementalSubscription?.lastDownloadJobId);

      const incrementalJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: incrementalSubscription.lastDownloadJobId,
        pluginId: 'kakuyomu',
      });
      const completedIncrementalSubscription = listTrackingSubscriptions('kakuyomu')
        .subscriptions.find((subscription) => subscription.externalId === '16817330662422093389');
      const updatedZip = await JSZip.loadAsync(await fs.promises.readFile(completedJob.outputPath));
      const updatedManifest = JSON.parse(
        await updatedZip.file('OEBPS/koyomi-kakuyomu.json')?.async('string') ?? '{}',
      ) as {chapters: Array<{id: string}>};
      const updatedDownloadedBook = database
        .prepare('SELECT id FROM books WHERE serial_url = ?')
        .get('https://kakuyomu.jp/works/16817330662422093389') as {id: string} | undefined;

      assert.equal(incrementalJob.status, 'completed');
      assert.equal(updatedDownloadedBook?.id, downloadedBook.id);
      assert.equal(completedIncrementalSubscription?.pendingEpisodeCount, 0);
      assert.equal(completedIncrementalSubscription?.lastUpdateStatus, 'checked');
      assert.equal(oldChapterRequestCount, 0);
      assert.equal(newChapterRequestCount, 1);
      assert.deepEqual(
        updatedManifest.chapters.map((chapter) => chapter.id),
        ['16817330662453131148', '16817330662453131149'],
      );

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://kakuyomu.jp/works/16818093078134217580') {
          return new Response(createRestrictedKakuyomuWorkHtml(), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://kakuyomu.jp/works/16818093078134217580/episodes/1681809308146441086') {
          return new Response(`
            <html>
              <body>
                <h1 class="widget-episodeTitle">Restricted Chapter</h1>
                <p>This chapter requires access.</p>
              </body>
            </html>
          `, {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      const restrictedSubscription = await createTrackingSubscription('kakuyomu', {
        shelfId: webShelf.id,
        url: 'https://kakuyomu.jp/works/16818093078134217580',
      });
      const failedInitialJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: restrictedSubscription.lastDownloadJobId,
        pluginId: 'kakuyomu',
      });
      const failedRestrictedSubscription = listTrackingSubscriptions('kakuyomu')
        .subscriptions.find((subscription) => subscription.externalId === '16818093078134217580');

      assert.equal(failedInitialJob.status, 'error');
      assert.equal(failedRestrictedSubscription?.enabled, false);
      assert.equal(failedRestrictedSubscription?.bookId, null);
      assert.equal(failedRestrictedSubscription?.lastUpdateStatus, 'error');
      assert.match(
        failedRestrictedSubscription?.lastUpdateError ?? '',
        /paid, member-only, deleted, or otherwise restricted episode/,
      );

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://kakuyomu.jp/works/16818093078134217580') {
          return new Response(createRestrictedKakuyomuWorkHtml(), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://kakuyomu.jp/works/16818093078134217580/episodes/1681809308146441086') {
          return new Response(`
            <html>
              <body>
                <h1 class="widget-episodeTitle">Retry Chapter</h1>
                <div class="widget-episodeBody"><p>Retry body.</p></div>
              </body>
            </html>
          `, {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      const {job: retryJob} = createTrackingSubscriptionDownloadJob('kakuyomu', restrictedSubscription.id);
      const completedRetryJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: retryJob.id,
        pluginId: 'kakuyomu',
      });
      const completedRestrictedSubscription = listTrackingSubscriptions('kakuyomu')
        .subscriptions.find((subscription) => subscription.externalId === '16818093078134217580');

      assert.equal(completedRetryJob.status, 'completed');
      assert.equal(completedRestrictedSubscription?.enabled, true);
      assert.ok(completedRestrictedSubscription?.bookId);
      assert.equal(completedRestrictedSubscription?.lastUpdateStatus, 'checked');

      deleteTrackingSubscription('kakuyomu', restrictedSubscription.id);
      assert.equal(
        listTrackingSubscriptions('kakuyomu')
          .subscriptions.some((subscription) => subscription.id === restrictedSubscription.id),
        false,
      );
      assert.throws(
        () => deleteTrackingSubscription('kakuyomu', restrictedSubscription.id),
        /Tracking subscription not found/,
      );

      globalThis.fetch = async () => new Response('<html><head></head><body></body></html>', {
        headers: {'Content-Type': 'text/html'},
        status: 200,
      });

      await assert.rejects(
        () => createTrackingSubscription('kakuyomu', {
          shelfId: webShelf.id,
          url: 'https://kakuyomu.jp/works/16817330662422093390',
        }),
        /Kakuyomu work title was not found/,
      );
    } finally {
      globalThis.fetch = originalFetch;
      process.chdir(originalCwd);
    }
  });
});

function createKakuyomuWorkHtml() {
  return `
    <html>
      <head>
        <meta property="og:title" content="Manual Kakuyomu Title（作者） - カクヨム">
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
          props: {
            pageProps: {
              __APOLLO_STATE__: {
                'User:author': {
                  __typename: 'User',
                  activityName: 'Downloaded Author',
                  id: 'author',
                },
                'Chapter:section-1': {
                  __typename: 'Chapter',
                  id: 'section-1',
                  title: 'Section One',
                },
                'Episode:16817330662453131148': {
                  __typename: 'Episode',
                  id: '16817330662453131148',
                  title: 'Downloaded Chapter',
                },
                'TableOfContentsSection:section-1': {
                  __typename: 'TableOfContentsSection',
                  chapter: {__ref: 'Chapter:section-1'},
                  episodeUnions: [{__ref: 'Episode:16817330662453131148'}],
                  id: 'section-1',
                },
                'Work:16817330662422093389': {
                  __typename: 'Work',
                  author: {__ref: 'User:author'},
                  id: '16817330662422093389',
                  introduction: 'Downloaded description.',
                  lastEpisodePublishedAt: '2026-06-08T00:00:00Z',
                  publishedAt: '2026-06-01T00:00:00Z',
                  tableOfContentsV2: [{__ref: 'TableOfContentsSection:section-1'}],
                  title: 'Downloaded Kakuyomu Title',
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

function createUpdatedKakuyomuWorkHtml() {
  return `
    <html>
      <head>
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
          props: {
            pageProps: {
              __APOLLO_STATE__: {
                'User:author': {
                  __typename: 'User',
                  activityName: 'Downloaded Author',
                  id: 'author',
                },
                'Chapter:section-1': {
                  __typename: 'Chapter',
                  id: 'section-1',
                  title: 'Section One',
                },
                'Episode:16817330662453131148': {
                  __typename: 'Episode',
                  id: '16817330662453131148',
                  publishedAt: '2026-06-08T00:00:00Z',
                  title: 'Downloaded Chapter',
                },
                'Episode:16817330662453131149': {
                  __typename: 'Episode',
                  id: '16817330662453131149',
                  publishedAt: '2026-06-09T00:00:00Z',
                  title: 'New Chapter',
                },
                'TableOfContentsSection:section-1': {
                  __typename: 'TableOfContentsSection',
                  chapter: {__ref: 'Chapter:section-1'},
                  episodeUnions: [
                    {__ref: 'Episode:16817330662453131148'},
                    {__ref: 'Episode:16817330662453131149'},
                  ],
                  id: 'section-1',
                },
                'Work:16817330662422093389': {
                  __typename: 'Work',
                  author: {__ref: 'User:author'},
                  id: '16817330662422093389',
                  introduction: 'Downloaded description.',
                  lastEpisodePublishedAt: '2026-06-09T00:00:00Z',
                  publishedAt: '2026-06-01T00:00:00Z',
                  tableOfContentsV2: [{__ref: 'TableOfContentsSection:section-1'}],
                  title: 'Downloaded Kakuyomu Title',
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

function createFlatKakuyomuWorkHtml() {
  return `
    <html>
      <head>
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
          props: {
            pageProps: {
              __APOLLO_STATE__: {
                'Episode:16816452219814575257': {
                  __typename: 'Episode',
                  id: '16816452219814575257',
                  title: 'Flat Chapter',
                },
                'TableOfContentsChapter:': {
                  __typename: 'TableOfContentsChapter',
                  chapter: null,
                  episodeUnions: [{__ref: 'Episode:16816452219814575257'}],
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
                  lastEpisodePublishedAt: '2026-06-08T00:00:00Z',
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

function createRestrictedKakuyomuWorkHtml() {
  return `
    <html>
      <head>
        <meta property="og:title" content="Restricted Kakuyomu Title（作者） - カクヨム">
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
          props: {
            pageProps: {
              __APOLLO_STATE__: {
                'User:restricted-author': {
                  __typename: 'User',
                  activityName: 'Restricted Author',
                  id: 'restricted-author',
                },
                'Work:16818093078134217580': {
                  __typename: 'Work',
                  author: {__ref: 'User:restricted-author'},
                  id: '16818093078134217580',
                  introduction: 'Restricted description.',
                  lastEpisodePublishedAt: '2026-06-08T00:00:00Z',
                  publishedAt: '2026-06-01T00:00:00Z',
                  tableOfContentsV2: [{__ref: 'TableOfContentsChapter:restricted-section'}],
                  title: 'Restricted Kakuyomu Title',
                },
                'TableOfContentsChapter:restricted-section': {
                  __typename: 'TableOfContentsChapter',
                  chapter: null,
                  episodeUnions: [{__ref: 'Episode:1681809308146441086'}],
                  id: 'restricted-section',
                  title: 'Restricted',
                },
                'Episode:1681809308146441086': {
                  __typename: 'Episode',
                  id: '1681809308146441086',
                  publishedAt: '2026-06-08T00:00:00Z',
                  title: 'Restricted Chapter',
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

async function waitForTrackingDownloadJob(input: {
  getTrackingSubscriptionDownloadJob: (pluginId: string, jobId: string) => unknown;
  jobId: string;
  pluginId: string;
}) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const job = input.getTrackingSubscriptionDownloadJob(input.pluginId, input.jobId) as {
      id: string;
      status: string;
      outputPath: string;
    } | null;

    if (job?.status === 'completed' || job?.status === 'error') {
      return job;
    }

    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error(`Tracking download job did not complete: ${input.jobId}`);
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-tracking-test-'));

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

  await fs.promises.writeFile(epubPath, await zip.generateAsync({type: 'nodebuffer'}));
}
