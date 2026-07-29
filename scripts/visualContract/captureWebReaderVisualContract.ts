import assert from 'node:assert/strict';
import {createServer, type Server} from 'node:http';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {
  launchChromeDevTools,
  type ChromeDevToolsClient,
} from '../../server/benchmarks/chromeDevToolsClient.js';
import {
  navigate,
  wait,
  waitForExpression,
} from '../../server/browserTests/readerSelectionBrowserInput.js';

interface VisualContract {
  environment: {
    colorScheme: string;
    locale: string;
    reducedMotion: boolean;
  };
  scenarios: Array<{id: string}>;
  viewports: Array<{
    height: number;
    id: string;
    width: number;
  }>;
}

const repositoryDirectory = path.resolve(import.meta.dirname, '../..');
const webAppDirectory = path.join(repositoryDirectory, 'build/visual-contract/web-app');
const screenshotDirectory = path.join(repositoryDirectory, 'build/visual-contract/web');
const readerScenarioIds = new Set(['reader-overlay', 'manga-reader-overlay']);
const mimeTypeByExtension: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const contract = JSON.parse(
  await readFile(
    path.join(repositoryDirectory, 'design/visual-test-contract.json'),
    'utf8',
  ),
) as VisualContract;
const scenarios = contract.scenarios.filter(({id}) => readerScenarioIds.has(id));

assert.deepEqual(
  scenarios.map(({id}) => id),
  [...readerScenarioIds],
);

const server = await startStaticServer();
const address = server.address();
assert.ok(address && typeof address === 'object');
const baseUrl = `http://127.0.0.1:${address.port}`;
const chrome = await launchChromeDevTools();

try {
  const target = await createVisualContractTarget(chrome.client);

  for (const scenario of scenarios) {
    for (const viewport of contract.viewports) {
      await chrome.client.send(
        'Emulation.setDeviceMetricsOverride',
        {
          deviceScaleFactor: 1,
          height: viewport.height,
          mobile: true,
          screenHeight: viewport.height,
          screenWidth: viewport.width,
          width: viewport.width,
        },
        target.sessionId,
      );
      await navigate(
        chrome.client,
        target.sessionId,
        `${baseUrl}/?scenario=${encodeURIComponent(scenario.id)}`,
      );
      await waitForExpression(
        chrome.client,
        target.sessionId,
        `document.querySelector('[data-visual-contract-ready="true"]') !== null
          && Array.from(document.images).length > 0
          && Array.from(document.images).every(
            (image) => image.complete && image.naturalWidth > 0
          )`,
      );
      await wait(750);
      const screenshot = await chrome.client.send<{data: string}>(
        'Page.captureScreenshot',
        {
          captureBeyondViewport: false,
          format: 'png',
          fromSurface: true,
        },
        target.sessionId,
      );
      const outputDirectory = path.join(screenshotDirectory, scenario.id);

      await mkdir(outputDirectory, {recursive: true});
      await writeFile(
        path.join(outputDirectory, `${viewport.id}.png`),
        Buffer.from(screenshot.data, 'base64'),
      );
    }
  }

  await writeFile(
    path.join(screenshotDirectory, 'capture.json'),
    `${JSON.stringify({
      environment: contract.environment,
      scenarios: scenarios.map(({id}) => id),
      viewports: contract.viewports,
    }, null, 2)}\n`,
  );
} finally {
  await chrome.close();
  await closeServer(server);
}

console.log(`Captured ${scenarios.length * contract.viewports.length} web reader screenshots.`);

async function createVisualContractTarget(client: ChromeDevToolsClient) {
  const {targetId} = await client.send<{targetId: string}>(
    'Target.createTarget',
    {url: 'about:blank'},
  );
  const {sessionId} = await client.send<{sessionId: string}>(
    'Target.attachToTarget',
    {
      flatten: true,
      targetId,
    },
  );

  await Promise.all([
    client.send('Page.enable', {}, sessionId),
    client.send('Runtime.enable', {}, sessionId),
    client.send(
      'Emulation.setEmulatedMedia',
      {
        features: [
          {
            name: 'prefers-color-scheme',
            value: contract.environment.colorScheme,
          },
          {
            name: 'prefers-reduced-motion',
            value: contract.environment.reducedMotion ? 'reduce' : 'no-preference',
          },
        ],
      },
      sessionId,
    ),
    client.send(
      'Emulation.setLocaleOverride',
      {locale: contract.environment.locale},
      sessionId,
    ),
    client.send(
      'Emulation.setTouchEmulationEnabled',
      {enabled: true, maxTouchPoints: 1},
      sessionId,
    ),
  ]);

  return {sessionId};
}

function startStaticServer() {
  const server = createServer(async (request, response) => {
    const requestUrl = new URL(request.url ?? '/', 'http://127.0.0.1');
    const requestedAsset = requestUrl.pathname.startsWith('/api/books/')
      ? requestUrl.searchParams.get('path')
      : requestUrl.pathname.slice(1);
    const relativePath = requestedAsset && requestedAsset !== ''
      ? requestedAsset
      : 'index.html';
    const filePath = resolveStaticPath(relativePath);

    try {
      const body = await readFile(filePath);
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Type': mimeTypeByExtension[path.extname(filePath)] ??
          'application/octet-stream',
      });
      response.end(body);
    } catch (error) {
      response.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
      response.end(error instanceof Error ? error.message : 'Not found');
    }
  });

  return new Promise<Server>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function resolveStaticPath(relativePath: string) {
  const resolvedPath = path.resolve(webAppDirectory, relativePath);
  const staticRoot = `${webAppDirectory}${path.sep}`;

  if (!resolvedPath.startsWith(staticRoot)) {
    throw new Error('Visual-contract asset path escapes the static root.');
  }

  return resolvedPath;
}

function closeServer(server: Server) {
  server.closeAllConnections();
  return new Promise<void>((resolve) => server.close(() => resolve()));
}
