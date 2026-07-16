import assert from 'node:assert/strict';
import {randomBytes, randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {Server} from 'node:http';
import type {Express} from 'express';

import {
  launchChromeDevTools,
  type ChromeDevToolsClient,
  type LaunchedChromeDevTools,
} from './chromeDevToolsClient.js';

const benchmarkUsername = `benchmark-${randomUUID()}`;
const benchmarkPassword = randomBytes(24).toString('base64url');
const benchmarkSecretKey = randomBytes(32).toString('base64url');
const maximumWarmRouteDurationMs = 200;
const minimumCatalogGridItemCount = 30;

const fixtureRootDirectoryPath = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-client-performance-'));
process.env.KOYOMI_AUTH_COOKIE_SECURE = 'false';
process.env.KOYOMI_AUTH_PASSWORD = benchmarkPassword;
process.env.KOYOMI_AUTH_USERNAME = benchmarkUsername;
process.env.KOYOMI_DATA_DIRECTORY = path.join(fixtureRootDirectoryPath, 'data');
process.env.KOYOMI_SECRET_KEY = benchmarkSecretKey;
process.env.LOG_STDOUT = 'false';

let chrome: LaunchedChromeDevTools | null = null;
let closeDatabase: (() => void) | null = null;
let server: Server | null = null;

try {
  const [
    {createKoyomiApp},
    {database},
    {createClientBrowserPerformanceFixture},
  ] = await Promise.all([
    import('../app.js'),
    import('../database.js'),
    import('./clientBrowserPerformanceFixtures.js'),
  ]);

  closeDatabase = () => database.close();
  createClientBrowserPerformanceFixture(fixtureRootDirectoryPath);
  const app = createKoyomiApp();
  server = await listenOnRandomPort(app);
  const address = server.address();

  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const authCookie = await createBenchmarkAuthCookie(baseUrl);
  chrome = await launchChromeDevTools();
  const target = await createBenchmarkTarget(chrome.client, baseUrl, authCookie);
  const apiRequests: string[] = [];
  let isMeasuringRoute = false;
  const unsubscribeRequestListener = chrome.client.on(
    'Network.requestWillBeSent',
    (params) => {
      const request = params.request as {url?: string} | undefined;

      if (isMeasuringRoute && request?.url?.includes('/api/')) {
        apiRequests.push(request.url);
      }
    },
    target.sessionId,
  );

  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('[data-shelf-card="true"]') !== null`,
  );
  await installLongTaskObserver(chrome.client, target.sessionId);
  isMeasuringRoute = true;
  await evaluate(chrome.client, target.sessionId, `(() => {
    window.__koyomiBrowserPerformance.longTasks = [];
    window.__koyomiBrowserPerformance.startedAt = performance.now();
    document.querySelector('nav a[href="/library"]').click();
    return true;
  })()`);
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('h1')?.textContent === 'Library'
      && document.querySelectorAll('[data-catalog-grid-item="true"]').length >= ${minimumCatalogGridItemCount}`,
  );
  await evaluate(chrome.client, target.sessionId, `new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  })`, true);
  isMeasuringRoute = false;
  const result = await evaluate<BrowserPerformanceResult>(
    chrome.client,
    target.sessionId,
    `(() => {
      const gridItems = [...document.querySelectorAll('[data-catalog-grid-item="true"]')];
      return {
        animatedItemCount: gridItems.filter((item) => item.dataset.catalogItemAnimated === 'true').length,
        contentVisibility: gridItems[gridItems.length - 1]
          ? getComputedStyle(gridItems[gridItems.length - 1]).contentVisibility
          : '',
        durationMs: performance.now() - window.__koyomiBrowserPerformance.startedAt,
        gridItemCount: gridItems.length,
        longTasks: window.__koyomiBrowserPerformance.longTasks,
      };
    })()`,
  );

  unsubscribeRequestListener();
  assert.equal(apiRequests.length, 0, `Warmed route issued API requests:\n${apiRequests.join('\n')}`);
  assert.ok(
    result.durationMs <= maximumWarmRouteDurationMs,
    `Warmed route took ${result.durationMs.toFixed(2)}ms; budget is ${maximumWarmRouteDurationMs}ms.`,
  );
  assert.ok(result.gridItemCount >= minimumCatalogGridItemCount);
  assert.ok(result.animatedItemCount <= 12);
  assert.equal(result.contentVisibility, 'auto');
  assert.deepEqual(result.longTasks, []);

  console.log(JSON.stringify({
    benchmark: 'client-browser-performance',
    ...result,
    apiRequestCount: apiRequests.length,
    maximumWarmRouteDurationMs,
  }, null, 2));

} finally {
  if (chrome) {
    await chrome.close();
  }

  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server?.close(() => resolve()));
  }

  closeDatabase?.();
  fs.rmSync(fixtureRootDirectoryPath, {force: true, recursive: true});
}

interface BrowserPerformanceResult {
  animatedItemCount: number;
  contentVisibility: string;
  durationMs: number;
  gridItemCount: number;
  longTasks: Array<{duration: number; startTime: number}>;
}

async function createBenchmarkTarget(
  client: ChromeDevToolsClient,
  baseUrl: string,
  authCookie: {name: string; value: string},
) {
  const {targetId} = await client.send<{targetId: string}>('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await client.send<{sessionId: string}>('Target.attachToTarget', {
    flatten: true,
    targetId,
  });

  await Promise.all([
    client.send('Page.enable', {}, sessionId),
    client.send('Runtime.enable', {}, sessionId),
    client.send('Network.enable', {}, sessionId),
    client.send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: 1,
      height: 900,
      mobile: false,
      width: 1440,
    }, sessionId),
  ]);
  const cookieResult = await client.send<{success: boolean}>('Network.setCookie', {
    name: authCookie.name,
    sameSite: 'Lax',
    url: baseUrl,
    value: authCookie.value,
  }, sessionId);

  assert.equal(cookieResult.success, true);
  const loaded = client.once('Page.loadEventFired', sessionId);
  await client.send('Page.navigate', {url: baseUrl}, sessionId);
  await loaded;

  return {sessionId, targetId};
}

async function createBenchmarkAuthCookie(baseUrl: string) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    body: JSON.stringify({
      password: benchmarkPassword,
      username: benchmarkUsername,
    }),
    headers: {
      'content-type': 'application/json',
      origin: baseUrl,
    },
    method: 'POST',
  });

  assert.equal(response.status, 200);
  const setCookie = response.headers.getSetCookie()[0];
  const cookiePair = setCookie?.split(';', 1)[0];
  const separatorIndex = cookiePair?.indexOf('=') ?? -1;

  assert.ok(cookiePair && separatorIndex > 0);

  return {
    name: cookiePair.slice(0, separatorIndex),
    value: decodeURIComponent(cookiePair.slice(separatorIndex + 1)),
  };
}

async function installLongTaskObserver(
  client: ChromeDevToolsClient,
  sessionId: string,
) {
  await evaluate(client, sessionId, `(() => {
    window.__koyomiBrowserPerformance = {
      longTasks: [],
      startedAt: 0,
    };
    new PerformanceObserver((list) => {
      window.__koyomiBrowserPerformance.longTasks.push(
        ...list.getEntries().map((entry) => ({
          duration: entry.duration,
          startTime: entry.startTime,
        })),
      );
    }).observe({entryTypes: ['longtask']});
    return true;
  })()`);
}

async function waitForExpression(
  client: ChromeDevToolsClient,
  sessionId: string,
  expression: string,
  timeoutMs = 15_000,
) {
  const startedAt = performance.now();

  while (performance.now() - startedAt < timeoutMs) {
    if (await evaluate<boolean>(client, sessionId, expression)) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error(`Browser condition timed out: ${expression}`);
}

async function evaluate<T>(
  client: ChromeDevToolsClient,
  sessionId: string,
  expression: string,
  awaitPromise = false,
) {
  const response = await client.send<{
    exceptionDetails?: {text?: string};
    result: {description?: string; value?: T};
  }>('Runtime.evaluate', {
    awaitPromise,
    expression,
    returnByValue: true,
  }, sessionId);

  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.text ?? response.result.description ?? 'Browser evaluation failed.');
  }

  return response.result.value as T;
}

function listenOnRandomPort(app: Express) {
  return new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, '127.0.0.1', () => resolve(nextServer));
  });
}
