import type {Response} from 'express';

import {writeSseEvent} from '../translation/sseEvents.js';

const notificationEventClients = new Set<Response>();
const keepAliveIntervalMs = 25000;

export function streamNotificationEvents(response: Response) {
  response.writeHead(200, {
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Content-Type': 'text/event-stream; charset=utf-8',
    'X-Accel-Buffering': 'no',
  });

  notificationEventClients.add(response);
  writeSseEvent(response, 'notifications-connected', {});

  const keepAliveInterval = setInterval(() => {
    response.write(': keep-alive\n\n');
  }, keepAliveIntervalMs);

  response.on('close', () => {
    clearInterval(keepAliveInterval);
    notificationEventClients.delete(response);
  });
}

export function broadcastNotificationsChanged() {
  for (const response of notificationEventClients) {
    writeSseEvent(response, 'notifications-changed', {});
  }
}
