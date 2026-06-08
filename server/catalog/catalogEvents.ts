import type {Response} from 'express';

import {writeSseEvent} from '../translation/sseEvents.js';

const catalogEventClients = new Set<Response>();
const keepAliveIntervalMs = 25000;

export function streamCatalogEvents(response: Response) {
  response.writeHead(200, {
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Content-Type': 'text/event-stream; charset=utf-8',
    'X-Accel-Buffering': 'no',
  });

  catalogEventClients.add(response);
  writeSseEvent(response, 'catalog-connected', {});

  const keepAliveInterval = setInterval(() => {
    response.write(': keep-alive\n\n');
  }, keepAliveIntervalMs);

  response.on('close', () => {
    clearInterval(keepAliveInterval);
    catalogEventClients.delete(response);
  });
}

export function broadcastCatalogChanged(input: {shelfId: string}) {
  for (const response of catalogEventClients) {
    writeSseEvent(response, 'catalog-changed', input);
  }
}
