import assert from 'node:assert/strict';
import test from 'node:test';

import {streamOpenAiTranslation} from './translationProviders.js';

test('sends manga images and prompts through the OpenAI Responses API', async () => {
  const originalFetch = globalThis.fetch;
  const receivedText: string[] = [];

  try {
    globalThis.fetch = (async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      assert.deepEqual(JSON.parse(String(init?.body)), {
        input: [{
          content: [
            {
              text: 'Translate the manga text.',
              type: 'input_text',
            },
            {
              detail: 'high',
              image_url: 'data:image/webp;base64,aW1hZ2U=',
              type: 'input_image',
            },
          ],
          role: 'user',
        }],
        model: 'gpt-5.5',
        stream: true,
      });

      return new Response(toReadableStream([
        'event: response.output_text.delta\n',
        'data: {"type":"response.output_text.delta","delta":"Translated"}\n\n',
        'data: [DONE]\n\n',
      ]), {
        headers: {'Content-Type': 'text/event-stream'},
        status: 200,
      });
    }) as typeof fetch;

    const translatedText = await streamOpenAiTranslation({
      apiKey: 'sk-test',
      baseUrl: 'https://api.openai.example/v1',
      imageDataUrl: 'data:image/webp;base64,aW1hZ2U=',
      model: 'gpt-5.5',
      onDelta: (text) => receivedText.push(text),
      prompt: 'Translate the manga text.',
      selectedText: '',
    });

    assert.equal(translatedText, 'Translated');
    assert.deepEqual(receivedText, ['Translated']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('sends the base model and reasoning effort separately for text translation', async (context) => {
  for (const effort of ['none', 'low', 'medium', 'high', 'xhigh', 'max']) {
    context.mock.method(globalThis, 'fetch', async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      assert.deepEqual(JSON.parse(String(init?.body)), {
        input: 'Translate to English\n\nBonjour',
        model: 'gpt-5.5',
        reasoning: {effort},
        stream: true,
      });
      return new Response(toReadableStream([
        'data: {"type":"response.output_text.delta","delta":"Hello"}\n\n',
        'data: [DONE]\n\n',
      ]));
    });

    assert.equal(await streamOpenAiTranslation({
      apiKey: 'sk-test',
      baseUrl: 'https://api.openai.example/v1',
      model: `gpt-5.5@${effort}`,
      onDelta: () => {},
      prompt: 'Translate to English',
      selectedText: 'Bonjour',
    }), 'Hello');
    context.mock.restoreAll();
  }
});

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
