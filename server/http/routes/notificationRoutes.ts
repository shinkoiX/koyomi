import type {Express} from 'express';

import {streamNotificationEvents} from '../../notifications/notificationEvents.js';
import {
  createNotificationRecord,
  deleteReadNotificationRecords,
  listNotificationRecords,
  markAllNotificationRecordsRead,
  markNotificationRecordRead,
} from '../../notificationService.js';
import {parseNotificationCreateInput} from '../notificationRequestParsers.js';

export function registerNotificationRoutes(app: Express) {
  app.get('/api/notifications/events', (_request, response) => {
    streamNotificationEvents(response);
  });

  app.get('/api/notifications', (_request, response) => {
    const notifications = listNotificationRecords();

    response.json({
      notifications,
      unreadCount: notifications.filter((notification) => notification.readAt === '').length,
    });
  });

  app.post('/api/notifications', (request, response) => {
    const parsedInput = parseNotificationCreateInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.status(201).json({notification: createNotificationRecord(parsedInput.data)});
  });

  app.patch('/api/notifications/:notificationId/read', (request, response) => {
    const notification = markNotificationRecordRead(request.params.notificationId);

    if (!notification) {
      response.status(404).json({error: 'Notification was not found.'});
      return;
    }

    response.json({notification});
  });

  app.post('/api/notifications/read-all', (_request, response) => {
    markAllNotificationRecordsRead();
    response.status(204).end();
  });

  app.delete('/api/notifications/read', (_request, response) => {
    deleteReadNotificationRecords();
    response.status(204).end();
  });
}
