import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('persists and manages notifications', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {
        createNotification,
        deleteReadNotifications,
        listNotifications,
        markAllNotificationsRead,
        markNotificationRead,
      } = await import('./notificationRepository.js');

      const firstNotification = createNotification({
        message: '1 files checked, 1 imported, 0 updated, 0 skipped, 0 errors',
        severity: 'success',
        title: 'Scan completed: Shelf A',
        type: 'shelf-scan',
      });
      const secondNotification = createNotification({
        data: {jobId: 'job-1'},
        message: '2 books checked, 1 applied, 1 failed, 0 skipped',
        relatedId: 'job-1',
        severity: 'warning',
        title: 'Metadata refresh completed: file-metadata',
        type: 'metadata-scrape',
      });
      const duplicateSecondNotification = createNotification({
        data: {jobId: 'job-1'},
        message: 'duplicate',
        relatedId: 'job-1',
        severity: 'warning',
        title: 'Duplicate',
        type: 'metadata-scrape',
      });
      const trackingNotification = createNotification({
        data: {subscriptionId: 'subscription-1'},
        message: '3 new episodes downloaded.',
        relatedId: 'tracking-job-1',
        severity: 'success',
        title: 'Tracking updated: Book A',
        type: 'tracking-update',
      });

      assert.equal(duplicateSecondNotification.id, secondNotification.id);

      const notifications = listNotifications();
      assert.deepEqual(
        new Set(notifications.map((notification) => notification.id)),
        new Set([firstNotification.id, secondNotification.id, trackingNotification.id]),
      );
      assert.notEqual(notifications.find((notification) => notification.id === firstNotification.id)?.readAt, '');
      assert.notEqual(notifications.find((notification) => notification.id === trackingNotification.id)?.readAt, '');
      assert.equal(notifications.find((notification) => notification.id === secondNotification.id)?.readAt, '');

      const readNotification = markNotificationRead(secondNotification.id);

      assert.equal(readNotification?.id, secondNotification.id);
      assert.notEqual(readNotification?.readAt, '');

      markAllNotificationsRead();
      assert.equal(listNotifications().filter((notification) => notification.readAt === '').length, 0);

      deleteReadNotifications();
      assert.deepEqual(listNotifications(), []);

      for (let index = 0; index < 55; index += 1) {
        createNotification({
          data: {index},
          message: `Upload ${index}`,
          severity: 'success',
          title: `Upload completed: Shelf ${index}`,
          type: 'shelf-upload',
        });
      }

      const limitedNotifications = listNotifications();

      assert.equal(limitedNotifications.length, 50);
      assert.equal(limitedNotifications.some((notification) => notification.title === 'Upload completed: Shelf 0'), false);
      assert.equal(limitedNotifications.some((notification) => notification.title === 'Upload completed: Shelf 54'), true);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-notification-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
