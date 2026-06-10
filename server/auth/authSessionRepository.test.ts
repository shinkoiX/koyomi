import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('stores, reads, expires, and revokes auth sessions', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalSecretKey = process.env.KOYOMI_SECRET_KEY;

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_SECRET_KEY = 'auth-session-test-secret';

      const {
        AuthSessionStorageNotConfiguredError,
        findActiveAuthSession,
        revokeAuthSession,
        saveAuthSession,
      } = await import('./authSessionRepository.js');

      saveAuthSession({
        displayName: 'koyomi',
        expiresAt: '2026-06-10T12:00:00.000Z',
        issuedAt: '2026-06-10T10:00:00.000Z',
        token: 'session-token',
        username: 'koyomi',
      });

      assert.deepEqual(findActiveAuthSession('session-token', new Date('2026-06-10T11:00:00.000Z')), {
        displayName: 'koyomi',
        expiresAt: '2026-06-10T12:00:00.000Z',
        issuedAt: '2026-06-10T10:00:00.000Z',
        username: 'koyomi',
      });
      process.env.KOYOMI_SECRET_KEY = 'different-auth-session-test-secret';
      assert.equal(findActiveAuthSession('session-token', new Date('2026-06-10T11:00:00.000Z')), null);
      process.env.KOYOMI_SECRET_KEY = 'auth-session-test-secret';
      assert.equal(findActiveAuthSession('session-token', new Date('2026-06-10T12:00:00.000Z')), null);

      revokeAuthSession('session-token', new Date('2026-06-10T11:30:00.000Z'));

      assert.equal(findActiveAuthSession('session-token', new Date('2026-06-10T11:31:00.000Z')), null);

      delete process.env.KOYOMI_SECRET_KEY;
      assert.throws(
        () => saveAuthSession({
          displayName: 'koyomi',
          expiresAt: '2026-06-10T12:00:00.000Z',
          issuedAt: '2026-06-10T10:00:00.000Z',
          token: 'unconfigured-session-token',
          username: 'koyomi',
        }),
        AuthSessionStorageNotConfiguredError,
      );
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

async function withTempDirectory(run: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-auth-session-test-'));

  try {
    await run(tempDirectoryPath);
  } finally {
    fs.rmSync(tempDirectoryPath, {force: true, recursive: true});
  }
}
