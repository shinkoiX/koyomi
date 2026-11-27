import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getGeminiStreamGenerateContentUrl,
  streamGeminiTranslation,
  streamOpenAiTranslation,
} from './translationProviders.js';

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

test('normalizes Google Gemini streaming endpoint URLs', () => {
  assert.equal(
    getGeminiStreamGenerateContentUrl('https://generativelanguage.googleapis.com/v1beta', 'gemini-2.5-flash'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
  );
  assert.equal(
    getGeminiStreamGenerateContentUrl('https://generativelanguage.googleapis.com', 'models/gemini-2.5-pro'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:streamGenerateContent?alt=sse',
  );
  assert.equal(
    getGeminiStreamGenerateContentUrl('https://proxy.example/v1', 'gemini-3-flash-preview'),
    'https://proxy.example/v1/models/gemini-3-flash-preview:streamGenerateContent?alt=sse',
  );
});

test('streams text, thoughts, and manga images through Google Gemini API', async (context) => {
  const receivedText: string[] = [];
  const receivedThinking: string[] = [];

  context.mock.method(globalThis, 'fetch', async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    assert.equal(
      String(input),
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    );
    assert.equal(init?.method, 'POST');
    assert.equal((init?.headers as Record<string, string>)?.['x-goog-api-key'], 'gemini-key');
    assert.deepEqual(JSON.parse(String(init?.body)), {
      contents: [
        {
          parts: [
            {text: 'Translate the manga text.'},
            {
              inlineData: {
                data: 'aW1hZ2U=',
                mimeType: 'image/webp',
              },
            },
          ],
          role: 'user',
        },
      ],
      generationConfig: {
        thinkingConfig: {
          includeThoughts: true,
          thinkingBudget: 2048,
        },
      },
    });

    return new Response(toReadableStream([
      'data: {"candidates":[{"content":{"parts":[{"text":"Internal chain","thought":true},{"text":"Hello "}]}}]}\n\n',
      'data: {"candidates":[{"content":{"parts":[{"text":"world"}]}}]}\n\n',
    ]), {
      headers: {'Content-Type': 'text/event-stream'},
      status: 200,
    });
  });

  const translatedText = await streamGeminiTranslation({
    apiKey: 'gemini-key',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    imageDataUrl: 'data:image/webp;base64,aW1hZ2U=',
    model: 'gemini-2.5-flash@low',
    onDelta: (text) => receivedText.push(text),
    onThinking: (text) => receivedThinking.push(text),
    prompt: 'Translate the manga text.',
    selectedText: '',
  });

  assert.equal(translatedText, 'Hello world');
  assert.deepEqual(receivedText, ['Hello ', 'world']);
  assert.deepEqual(receivedThinking, ['Internal chain']);
  context.mock.restoreAll();
});

test('maps thinkingLevel and includeThoughts for non-2.5 Gemini models with reasoning effort', async (context) => {
  context.mock.method(globalThis, 'fetch', async (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    assert.deepEqual(JSON.parse(String(init?.body)), {
      contents: [
        {
          parts: [{text: 'Translate to EN\n\nこんにちは'}],
          role: 'user',
        },
      ],
      generationConfig: {
        thinkingConfig: {
          includeThoughts: true,
          thinkingLevel: 'HIGH',
        },
      },
    });

    return new Response(toReadableStream([
      'data: {"candidates":[{"content":{"parts":[{"text":"Hello"}]}}]}\n\n',
    ]), {
      headers: {'Content-Type': 'text/event-stream'},
      status: 200,
    });
  });

  assert.equal(await streamGeminiTranslation({
    apiKey: 'gemini-key',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-3-flash-preview@high',
    onDelta: () => {},
    prompt: 'Translate to EN',
    selectedText: 'こんにちは',
  }), 'Hello');
  context.mock.restoreAll();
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
