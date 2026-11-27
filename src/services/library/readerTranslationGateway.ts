import type {ReaderSelectionTranslationRequest} from '@/features/library/models/types';
import {getCsrfHeader} from '@/features/auth/models/authSession';
import {messages} from '@/i18n';

export interface ReaderTranslationGateway {
  translateReaderSelection(
    input: ReaderSelectionTranslationRequest,
    handlers: {
      onDone: (metadata: {cacheHit: boolean}) => void;
      onError: (message: string) => void;
      onText: (text: string) => void;
      onThinking?: (text: string) => void;
    },
    signal?: AbortSignal,
  ): Promise<void>;
}

export const readerTranslationGateway: ReaderTranslationGateway = {
  async translateReaderSelection(input, handlers, signal) {
    const response = await fetch('/api/reader/translate', {
      body: JSON.stringify(input),
      credentials: 'same-origin',
      headers: {
        'Accept': 'text/event-stream',
        'Content-Type': 'application/json',
        ...getCsrfHeader(),
      },
      method: 'POST',
      signal,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null) as {error?: unknown} | null;
      handlers.onError(typeof payload?.error === 'string'
        ? payload.error
        : messages.reader.selection.translationRequestFailed);
      return;
    }

    if (!response.body) {
      handlers.onError(messages.reader.selection.translationStreamUnavailable);
      return;
    }

    for await (const event of parseSseStream(response.body)) {
      if (event.event === 'thinking') {
        const payload = parseSseJson<{text?: unknown}>(event.data);
        if (typeof payload?.text === 'string') {
          handlers.onThinking?.(payload.text);
        }
        continue;
      }

      if (event.event === 'delta') {
        const payload = parseSseJson<{text?: unknown}>(event.data);
        if (typeof payload?.text === 'string') {
          handlers.onText(payload.text);
        }
        continue;
      }

      if (event.event === 'done') {
        const payload = parseSseJson<{cacheHit?: unknown}>(event.data);
        handlers.onDone({cacheHit: payload?.cacheHit === true});
        continue;
      }

      if (event.event === 'error') {
        const payload = parseSseJson<{message?: unknown}>(event.data);
        handlers.onError(typeof payload?.message === 'string'
          ? payload.message
          : messages.reader.selection.translationFailed);
      }
    }
  },
};

async function* parseSseStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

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

function parseSseJson<T>(data: string): T | null {
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}
