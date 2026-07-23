import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {RequestListener} from 'node:http';
import type {AddressInfo} from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import sharp from 'sharp';

test('renders one authenticated collage image from four cover assets', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalSecretKey = process.env.KOYOMI_SECRET_KEY;

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_SECRET_KEY = 'cover-collage-route-test-secret';

      const {coverAssetsDirectoryPath} = await import('../dataPaths.js');
      const {createShelfCoverCollageAsset} = await import('../catalog/shelfCoverCollageAssets.js');
      const {createKoyomiApp} = await import('../app.js');
      const {createAuthSession} = await import('../auth/authService.js');
      const {saveAuthSession} = await import('../auth/authSessionRepository.js');
      const session = createAuthSession(
        {password: 'password', username: 'reader'},
        {
          KOYOMI_AUTH_PASSWORD: 'password',
          KOYOMI_AUTH_USERNAME: 'reader',
          KOYOMI_SECRET_KEY: 'cover-collage-route-test-secret',
        },
      );

      fs.mkdirSync(coverAssetsDirectoryPath, {recursive: true});
      const covers = await Promise.all(Array.from({length: 4}, async (_, index) => {
        const fileName = `${index}.thumb.webp`;
        await sharp({
          create: {
            background: {b: 40 + index * 30, g: 80, r: 180},
            channels: 3,
            height: 300,
            width: 200,
          },
        }).webp().toFile(path.join(coverAssetsDirectoryPath, fileName));
        return `/api/assets/covers/${fileName}`;
      }));
      const collage = createShelfCoverCollageAsset(covers, 'portrait');
      const app = createKoyomiApp();

      saveAuthSession(session);

      await withHttpServer(app, async (baseUrl) => {
        const anonymousResponse = await fetch(`${baseUrl}${collage.cover}`);

        assert.equal(anonymousResponse.status, 401);

        const authenticatedResponse = await fetch(`${baseUrl}${collage.cover}`, {
          headers: {
            cookie: `koyomi_session=${session.token}`,
          },
        });
        const metadata = await sharp(await authenticatedResponse.arrayBuffer()).metadata();

        assert.equal(authenticatedResponse.status, 200);
        assert.equal(authenticatedResponse.headers.get('content-type'), 'image/webp');
        assert.equal(metadata.width, 480);
        assert.equal(metadata.height, 720);
      });
    } finally {
      process.chdir(originalCwd);
      if (originalSecretKey === undefined) {
        delete process.env.KOYOMI_SECRET_KEY;
      } else {
        process.env.KOYOMI_SECRET_KEY = originalSecretKey;
      }
    }
  });
});

async function withHttpServer(app: RequestListener, run: (baseUrl: string) => Promise<void>) {
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  try {
    const address = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}

async function withTempDirectory(run: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-collage-route-test-'));

  try {
    await run(tempDirectoryPath);
  } finally {
    fs.rmSync(tempDirectoryPath, {force: true, recursive: true});
  }
}
