import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('stores, reads, expires, and revokes auth sessions', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {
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
      assert.equal(findActiveAuthSession('session-token', new Date('2026-06-10T12:00:00.000Z')), null);

      revokeAuthSession('session-token', new Date('2026-06-10T11:30:00.000Z'));

      assert.equal(findActiveAuthSession('session-token', new Date('2026-06-10T11:31:00.000Z')), null);
    } finally {
      process.chdir(originalCwd);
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
