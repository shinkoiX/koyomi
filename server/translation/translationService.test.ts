import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import type {Response} from 'express';

test('streams reader selection translations, caches results, and writes full text logs when enabled', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalFetch = globalThis.fetch;
    const originalSecretKey = process.env.KOYOMI_SECRET_KEY;

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_SECRET_KEY = 'translation-service-test-secret';

      const {updateReaderSelectionMenuSettings} = await import('../settings/readerSelectionMenuSettingsRepository.js');
      const {updateTranslationSettings} = await import('../settings/translationSettingsRepository.js');
      const {streamReaderSelectionTranslation} = await import('../translationService.js');

      updateReaderSelectionMenuSettings({
        actions: [
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Translate to ZH',
      });
      updateTranslationSettings({
        apiKey: 'sk-test',
        baseUrl: 'https://api.openai.example/v1',
        fullTextLoggingEnabled: true,
        model: 'gpt-5.5',
        provider: 'openai',
        targetLang: 'ZH',
      });

      let upstreamRequestCount = 0;
      globalThis.fetch = (async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        upstreamRequestCount += 1;
        assert.equal(init?.method, 'POST');
        assert.equal((init?.headers as Record<string, string>)?.Authorization, 'Bearer sk-test');
        assert.deepEqual(JSON.parse(String(init?.body)), {
          input: 'Translate to ZH\n\nHello',
          model: 'gpt-5.5',
          stream: true,
        });

        return new Response(toReadableStream([
          'event: response.output_text.delta\n',
          'data: {"type":"response.output_text.delta","delta":"你好"}\n\n',
          'data: [DONE]\n\n',
        ]), {
          headers: {'Content-Type': 'text/event-stream'},
          status: 200,
        });
      }) as typeof fetch;

      const firstResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'Hello'}, firstResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(firstResponse.output), [
        {event: 'delta', data: {text: '你好'}},
        {event: 'done', data: {cacheHit: false}},
      ]);

      const secondResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'Hello'}, secondResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(secondResponse.output), [
        {event: 'delta', data: {text: '你好'}},
        {event: 'done', data: {cacheHit: true}},
      ]);

      const fullTextLogPath = path.join(tempDirectoryPath, 'data', 'logs', 'translation-full.jsonl');
      const fullTextLog = await fs.promises.readFile(fullTextLogPath, 'utf8');
      const logRecord = JSON.parse(fullTextLog.trim()) as Record<string, unknown>;

      assert.equal(logRecord.bookId, 'book-1');
      assert.equal(logRecord.prompt, 'Translate to ZH');
      assert.equal(logRecord.selectedText, 'Hello');
      assert.equal(logRecord.translatedText, '你好');

      updateTranslationSettings({
        apiKey: 'deeplx-key',
        baseUrl: 'https://deeplx.example/api',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        provider: 'deeplx',
        targetLang: 'JA',
      });

      upstreamRequestCount = 0;
      globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        upstreamRequestCount += 1;
        assert.equal(String(input), 'https://deeplx.example/api/translate');
        assert.equal(init?.method, 'POST');
        assert.equal((init?.headers as Record<string, string>)?.Authorization, 'Bearer deeplx-key');
        assert.deepEqual(JSON.parse(String(init?.body)), {
          source_lang: 'auto',
          target_lang: 'JA',
          text: 'Hello',
        });

        return new Response(JSON.stringify({data: 'こんにちは'}), {
          headers: {'Content-Type': 'application/json'},
          status: 200,
        });
      }) as typeof fetch;

      const deepLxFirstResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'Hello'}, deepLxFirstResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(deepLxFirstResponse.output), [
        {event: 'delta', data: {text: 'こんにちは'}},
        {event: 'done', data: {cacheHit: false}},
      ]);

      const deepLxSecondResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'Hello'}, deepLxSecondResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(deepLxSecondResponse.output), [
        {event: 'delta', data: {text: 'こんにちは'}},
        {event: 'done', data: {cacheHit: true}},
      ]);
    } finally {
      process.chdir(originalCwd);
      globalThis.fetch = originalFetch;

      if (originalSecretKey === undefined) {
        delete process.env.KOYOMI_SECRET_KEY;
      } else {
        process.env.KOYOMI_SECRET_KEY = originalSecretKey;
      }
    }
  });
});

function createFakeResponse() {
  const chunks: string[] = [];
  const response = {
    end: () => undefined,
    headersSent: false,
    locals: {
      requestId: 'translation-service-test-request',
    },
    write: (chunk: string) => {
      chunks.push(chunk);
      return true;
    },
    writeHead: () => {
      response.headersSent = true;
      return response;
    },
  };

  return {
    output: chunks,
    response: response as unknown as Response,
  };
}

function parseSseEvents(chunks: string[]) {
  return chunks.join('').trim().split(/\n\n/).map((rawEvent) => {
    const event = {data: '', event: 'message'};

    for (const line of rawEvent.split(/\n/)) {
      if (line.startsWith('event:')) {
        event.event = line.slice('event:'.length).trim();
        continue;
      }

      if (line.startsWith('data:')) {
        event.data += line.slice('data:'.length).trim();
      }
    }

    return {
      data: JSON.parse(event.data) as unknown,
      event: event.event,
    };
  });
}

function toReadableStream(chunks: string[]) {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }

      controller.close();
    },
  });
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-translation-service-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
