import type {Response} from 'express';

export function writeSseEvent(response: Response, event: string, data: unknown) {
  response.write(`event: ${event}\n`);
  response.write(`data: ${JSON.stringify(data)}\n\n`);
}

export async function* parseSseStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const {done, value} = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, {stream: true});
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';

      for (const part of parts) {
        yield parseSseEvent(part);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      yield parseSseEvent(buffer);
    }
  } finally {
    reader.releaseLock();
  }
}

function parseSseEvent(rawEvent: string) {
  const event = {data: '', event: 'message'};

  for (const line of rawEvent.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event.event = line.slice('event:'.length).trim();
      continue;
    }

    if (line.startsWith('data:')) {
      event.data += `${line.slice('data:'.length).trimStart()}\n`;
    }
  }

  event.data = event.data.replace(/\n$/, '');
  return event;
}
