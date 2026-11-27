import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import type {Response} from 'express';

test('streams reader selection translations and caches results through the shared translation cache', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalFetch = globalThis.fetch;
    const originalLogFile = process.env.LOG_FILE;
    const originalLogPretty = process.env.LOG_PRETTY;
    const originalLogStdout = process.env.LOG_STDOUT;
    const originalSecretKey = process.env.KOYOMI_SECRET_KEY;
    let closeDatabase: (() => void) | null = null;

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_SECRET_KEY = 'translation-service-test-secret';
      process.env.LOG_FILE = os.devNull;
      process.env.LOG_PRETTY = 'false';
      process.env.LOG_STDOUT = 'false';

      const {database} = await import('../database.js');
      const {updateReaderSelectionMenuSettings} = await import('../settings/readerSelectionMenuSettingsRepository.js');
      const {InvalidTranslationSettingsError, updateTranslationSettings} = await import('../settings/translationSettingsRepository.js');
      const {streamReaderSelectionTranslation} = await import('../translationService.js');
      closeDatabase = () => database.close();

      updateReaderSelectionMenuSettings({
        actions: [
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Translate to EN',
      });
      assert.throws(() => updateTranslationSettings({
        apiKey: 'sk-test',
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5@invalid',
        models: ['gpt-5.5@invalid'],
        provider: 'openai',
        targetLang: 'EN',
      }), InvalidTranslationSettingsError);

      const savedSettings = updateTranslationSettings({
        apiKey: 'sk-test',
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5@low',
        models: ['gpt-5.5@low', 'gpt-5.5@high'],
        provider: 'openai',
        targetLang: 'EN',
      });
      assert.equal(savedSettings.defaultModel, 'gpt-5.5@low');
      assert.deepEqual(savedSettings.models, ['gpt-5.5@low', 'gpt-5.5@high']);

      let upstreamRequestCount = 0;
      globalThis.fetch = (async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        upstreamRequestCount += 1;
        assert.equal(init?.method, 'POST');
        assert.equal((init?.headers as Record<string, string>)?.Authorization, 'Bearer sk-test');
        const body = JSON.parse(String(init?.body)) as {
          input: string; model: string; reasoning: {effort: string}; stream: boolean;
        };
        assert.equal(body.input, 'Translate to EN\n\nGood morning');
        assert.equal(body.stream, true);
        assert.equal(body.model, 'gpt-5.5');
        assert.equal(body.reasoning.effort, upstreamRequestCount === 1 ? 'low' : 'high');
        const translatedText = body.reasoning.effort === 'high' ? 'Good morning!' : 'Good morning';

        return new Response(toReadableStream([
          'event: response.output_text.delta\n',
          `data: ${JSON.stringify({type: 'response.output_text.delta', delta: translatedText})}\n\n`,
          'data: [DONE]\n\n',
        ]), {
          headers: {'Content-Type': 'text/event-stream'},
          status: 200,
        });
      }) as typeof fetch;

      const firstResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'Good morning'}, firstResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(firstResponse.output), [
        {event: 'delta', data: {text: 'Good morning'}},
        {event: 'done', data: {cacheHit: false}},
      ]);

      const secondResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'Good morning'}, secondResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(secondResponse.output), [
        {event: 'delta', data: {text: 'Good morning'}},
        {event: 'done', data: {cacheHit: true}},
      ]);

      const alternateModelResponse = createFakeResponse();
      await streamReaderSelectionTranslation({
        bookId: 'book-1',
        model: 'gpt-5.5@high',
        selectedText: 'Good morning',
      }, alternateModelResponse.response);
      assert.equal(upstreamRequestCount, 2);
      assert.deepEqual(parseSseEvents(alternateModelResponse.output), [
        {event: 'delta', data: {text: 'Good morning!'}},
        {event: 'done', data: {cacheHit: false}},
      ]);

      const cachedAlternateModelResponse = createFakeResponse();
      await streamReaderSelectionTranslation({
        bookId: 'book-1',
        model: 'gpt-5.5@high',
        selectedText: 'Good morning',
      }, cachedAlternateModelResponse.response);
      assert.equal(upstreamRequestCount, 2);
      assert.deepEqual(parseSseEvents(cachedAlternateModelResponse.output), [
        {event: 'delta', data: {text: 'Good morning!'}},
        {event: 'done', data: {cacheHit: true}},
      ]);

      const unconfiguredModelResponse = createFakeResponse();
      await streamReaderSelectionTranslation({
        bookId: 'book-1',
        model: 'gpt-unconfigured',
        selectedText: 'Good morning',
      }, unconfiguredModelResponse.response);
      assert.equal(upstreamRequestCount, 2);
      assert.deepEqual(parseSseEvents(unconfiguredModelResponse.output), [
        {event: 'error', data: {message: 'Translation model is not configured.'}},
      ]);

      let upstreamRequestAborted = false;
      globalThis.fetch = ((_input: Parameters<typeof fetch>[0], init?: RequestInit) => (
        new Promise<globalThis.Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            upstreamRequestAborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          }, {once: true});
        })
      )) as typeof fetch;
      const abortController = new AbortController();
      const abortedResponse = createFakeResponse();
      const abortedTranslation = streamReaderSelectionTranslation(
        {bookId: 'book-1', selectedText: 'Cancel this translation'},
        abortedResponse.response,
        abortController.signal,
      );
      abortController.abort();
      await abortedTranslation;
      assert.equal(upstreamRequestAborted, true);
      assert.deepEqual(abortedResponse.output, []);

      await assert.rejects(
        fs.promises.access(path.join(tempDirectoryPath, 'data', 'logs', 'translation-full.jsonl')),
        {code: 'ENOENT'},
      );

      updateTranslationSettings({
        apiKey: 'deeplx-key',
        baseUrl: 'https://deeplx.example/api',
        defaultModel: 'gpt-5.5',
        models: ['gpt-5.5', 'gpt-5.5-mini'],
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

      const deepLxImageResponse = createFakeResponse();
      await streamReaderSelectionTranslation({
        bookId: 'book-1',
        mangaImage: {
          doublePageIncludesCover: false,
          pageIndex: 0,
          pageLayout: 'single',
          pageTurnDirection: 'rightToLeft',
          volumeId: 'volume-1',
        },
        selectedText: '',
      }, deepLxImageResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(deepLxImageResponse.output), [
        {event: 'error', data: {message: 'DeepLX does not accept images.'}},
      ]);

      const geminiSettings = updateTranslationSettings({
        apiKey: 'gemini-key',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        defaultModel: 'gemini-2.5-flash',
        models: ['gemini-2.5-flash', 'gemini-2.5-pro@low'],
        provider: 'gemini',
        targetLang: 'EN',
      });
      assert.equal(geminiSettings.provider, 'gemini');
      assert.equal(geminiSettings.defaultModel, 'gemini-2.5-flash');
      assert.deepEqual(geminiSettings.models, ['gemini-2.5-flash', 'gemini-2.5-pro@low']);
      assert.equal(geminiSettings.geminiApiKeyConfigured, true);
      assert.equal(geminiSettings.openAiDefaultModel, 'gpt-5.5@low');
      assert.deepEqual(geminiSettings.openAiModels, ['gpt-5.5@low', 'gpt-5.5@high']);

      upstreamRequestCount = 0;
      globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        upstreamRequestCount += 1;
        assert.equal(
          String(input),
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
        );
        assert.equal((init?.headers as Record<string, string>)?.['x-goog-api-key'], 'gemini-key');
        assert.deepEqual(JSON.parse(String(init?.body)), {
          contents: [
            {
              parts: [{text: 'Translate to EN\n\nおはよう'}],
              role: 'user',
            },
          ],
          generationConfig: {
            thinkingConfig: {
              includeThoughts: true,
            },
          },
        });

        return new Response(toReadableStream([
          'data: {"candidates":[{"content":{"parts":[{"text":"Thinking step","thought":true}]}}]}\n\n',
          'data: {"candidates":[{"content":{"parts":[{"text":"Good "}]}}]}\n\n',
          'data: {"candidates":[{"content":{"parts":[{"text":"morning"}]}}]}\n\n',
        ]), {
          headers: {'Content-Type': 'text/event-stream'},
          status: 200,
        });
      }) as typeof fetch;

      const geminiFirstResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'おはよう'}, geminiFirstResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(geminiFirstResponse.output), [
        {event: 'thinking', data: {text: 'Thinking step'}},
        {event: 'delta', data: {text: 'Good '}},
        {event: 'delta', data: {text: 'morning'}},
        {event: 'done', data: {cacheHit: false}},
      ]);

      const geminiCachedResponse = createFakeResponse();
      await streamReaderSelectionTranslation({bookId: 'book-1', selectedText: 'おはよう'}, geminiCachedResponse.response);
      assert.equal(upstreamRequestCount, 1);
      assert.deepEqual(parseSseEvents(geminiCachedResponse.output), [
        {event: 'delta', data: {text: 'Good morning'}},
        {event: 'done', data: {cacheHit: true}},
      ]);
    } finally {
      closeDatabase?.();
      process.chdir(originalCwd);
      globalThis.fetch = originalFetch;
      restoreEnvironmentVariable('KOYOMI_SECRET_KEY', originalSecretKey);
      restoreEnvironmentVariable('LOG_FILE', originalLogFile);
      restoreEnvironmentVariable('LOG_PRETTY', originalLogPretty);
      restoreEnvironmentVariable('LOG_STDOUT', originalLogStdout);
    }
  });
});

function restoreEnvironmentVariable(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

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
