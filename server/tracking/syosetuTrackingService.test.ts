import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('registers Syosetu tracking and downloads only new chapters during updates', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalFetch = globalThis.fetch;

    try {
      process.chdir(tempDirectoryPath);

      const {database} = await import('../database.js');
      const {getBookContentRevision} = await import('../books/bookFileRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {isBookCompleted, markBookCompleted} = await import('../library/completedBookRepository.js');
      const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
      const {saveReadingProgress} = await import('../library/readingProgressService.js');
      const {listNotifications} = await import('../notifications/notificationRepository.js');
      const {updatePluginSettings} = await import('../settings/pluginSettingsRepository.js');
      const {
        createTrackingSubscription,
        getTrackingSubscriptionDownloadJob,
        listTrackingSubscriptions,
        runTrackingUpdateScan,
      } = await import('./trackingService.js');

      updatePluginSettings({enabledPluginIds: ['syosetu']});

      const webUploadsDirectoryPath = path.join(tempDirectoryPath, 'web-uploads');
      await fs.promises.mkdir(webUploadsDirectoryPath, {recursive: true});

      const webShelf = createShelf({
        bookType: 'NovelWeb',
        name: `Syosetu Web ${Date.now()}`,
        uploadsPath: './web-uploads',
        watchedPath: '',
      });

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/') {
          return new Response(createSyosetuCatalogPage(1), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/1/') {
          return new Response(createSyosetuEpisodePage(1, 'Downloaded body.'), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      const subscription = await createTrackingSubscription('syosetu', {
        shelfId: webShelf.id,
        url: 'https://ncode.syosetu.com/n8810eu/?p=12',
      });
      const completedJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: subscription.lastDownloadJobId,
        pluginId: 'syosetu',
      });
      const downloadedBook = database
        .prepare('SELECT id, serial_url FROM books WHERE serial_url = ?')
        .get('https://ncode.syosetu.com/n8810eu/') as {id: string; serial_url: string} | undefined;
      const completedSubscription = listTrackingSubscriptions('syosetu')
        .subscriptions.find((item) => item.externalId === 'n8810eu');
      const downloadCompletedNotification = listNotifications()
        .find((notification) => notification.data.jobId === completedJob.id);

      assert.equal(subscription.bookId, null);
      assert.equal(subscription.enabled, true);
      assert.equal(subscription.title, 'Syosetu Work');
      assert.equal(completedJob.status, 'completed');
      assert.ok(completedJob.outputPath.endsWith('Syosetu Work-n8810eu.epub'));
      assert.ok(downloadedBook);
      assert.equal(completedSubscription?.bookId, downloadedBook.id);
      assert.equal(downloadCompletedNotification?.title, 'Syosetu downloaded: Syosetu Work');
      const originalContentRevision = getBookContentRevision(downloadedBook.id);
      const originalProgress = saveReadingProgress({
        bookId: downloadedBook.id,
        bookProgress: 1,
        chapterId: '1',
        chapterProgress: 1,
        chapterTitle: 'Episode 1',
        contentRevision: originalContentRevision,
        paragraphIndex: 7,
        paragraphOffsetPx: 12,
      });
      assert.equal(isBookCompleted(downloadedBook.id), true);

      let oldChapterRequestCount = 0;
      let newChapterRequestCount = 0;

      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/') {
          return new Response(createSyosetuCatalogPage(2), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/1/') {
          oldChapterRequestCount += 1;
          throw new Error('Existing chapter should not be downloaded during incremental update.');
        }

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/2/') {
          newChapterRequestCount += 1;
          return new Response(createSyosetuEpisodePage(2, 'New body.'), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      await runTrackingUpdateScan();

      const incrementalSubscription = listTrackingSubscriptions('syosetu')
        .subscriptions.find((item) => item.externalId === 'n8810eu');
      const incrementalJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: incrementalSubscription?.lastDownloadJobId ?? '',
        pluginId: 'syosetu',
      });
      const updatedZip = await JSZip.loadAsync(await fs.promises.readFile(completedJob.outputPath));
      const updatedManifest = JSON.parse(
        await updatedZip.file('OEBPS/koyomi-syosetu.json')?.async('string') ?? '{}',
      ) as {chapters: Array<{id: string}>};

      assert.equal(incrementalJob.status, 'completed');
      assert.equal(isBookCompleted(downloadedBook.id), false);
      const updatedProgress = getCurrentReadingProgress(downloadedBook.id);
      assert.deepEqual(updatedProgress, {
        ...originalProgress.progress,
        contentRevision: getBookContentRevision(downloadedBook.id),
      });
      assert.notEqual(
        updatedProgress?.contentRevision,
        originalContentRevision,
      );
      assert.equal(oldChapterRequestCount, 0);
      assert.equal(newChapterRequestCount, 1);
      assert.deepEqual(updatedManifest.chapters.map((chapter) => chapter.id), ['1', '2']);

      assert.equal(markBookCompleted(downloadedBook.id), true);
      globalThis.fetch = async (request) => {
        const requestUrl = request instanceof Request ? request.url : String(request);

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/') {
          return new Response(createSyosetuCatalogPage(3), {
            headers: {'Content-Type': 'text/html'},
            status: 200,
          });
        }

        if (requestUrl === 'https://ncode.syosetu.com/n8810eu/3/') {
          throw new Error('Incremental download failed.');
        }

        throw new Error(`Unexpected fetch URL: ${requestUrl}`);
      };

      await runTrackingUpdateScan();

      const failedUpdateSubscription = listTrackingSubscriptions('syosetu')
        .subscriptions.find((item) => item.externalId === 'n8810eu');
      const failedUpdateJob = await waitForTrackingDownloadJob({
        getTrackingSubscriptionDownloadJob,
        jobId: failedUpdateSubscription?.lastDownloadJobId ?? '',
        pluginId: 'syosetu',
      });

      assert.equal(failedUpdateJob.status, 'error');
      assert.equal(isBookCompleted(downloadedBook.id), true);
    } finally {
      globalThis.fetch = originalFetch;
      process.chdir(originalCwd);
    }
  });
});

function createSyosetuCatalogPage(chapterCount: number) {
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
        <div class="p-eplist">
          ${Array.from({length: chapterCount}, (_, index) => {
            const chapterId = index + 1;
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

function createSyosetuEpisodePage(episodeId: number, body: string) {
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

async function waitForTrackingDownloadJob(input: {
  getTrackingSubscriptionDownloadJob: (pluginId: string, jobId: string) => unknown;
  jobId: string;
  pluginId: string;
}) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const job = input.getTrackingSubscriptionDownloadJob(input.pluginId, input.jobId) as {
      id: string;
      outputPath: string;
      status: string;
    } | null;

    if (job?.status === 'completed' || job?.status === 'error') {
      return job;
    }

    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error(`Tracking download job did not complete: ${input.jobId}`);
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-syosetu-tracking-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
