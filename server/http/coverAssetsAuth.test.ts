import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {RequestListener} from 'node:http';
import type {AddressInfo} from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('protects cover assets behind the API auth session', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalSecretKey = process.env.KOYOMI_SECRET_KEY;

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_SECRET_KEY = 'cover-assets-auth-test-secret';

      const {coverAssetsDirectoryPath} = await import('../dataPaths.js');
      const {createKoyomiApp} = await import('../app.js');
      const {createAuthSession} = await import('../auth/authService.js');
      const {saveAuthSession} = await import('../auth/authSessionRepository.js');
      const app = createKoyomiApp();
      const session = createAuthSession(
        {password: 'password', username: 'reader'},
        {
          KOYOMI_AUTH_PASSWORD: 'password',
          KOYOMI_AUTH_USERNAME: 'reader',
          KOYOMI_SECRET_KEY: 'cover-assets-auth-test-secret',
        },
      );

      fs.mkdirSync(coverAssetsDirectoryPath, {recursive: true});
      fs.writeFileSync(path.join(coverAssetsDirectoryPath, 'cover.txt'), 'protected-cover');
      saveAuthSession(session);

      await withHttpServer(app, async (baseUrl) => {
        const anonymousResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`);

        assert.equal(anonymousResponse.status, 401);

        const authenticatedResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
          headers: {
            cookie: `koyomi_session=${session.token}`,
          },
        });

        assert.equal(authenticatedResponse.status, 200);
        assert.equal(await authenticatedResponse.text(), 'protected-cover');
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
  const tempDirectoryPath = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-cover-assets-auth-test-'));

  try {
    await run(tempDirectoryPath);
  } finally {
    fs.rmSync(tempDirectoryPath, {force: true, recursive: true});
  }
}
