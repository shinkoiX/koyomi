import {parseSseStream} from './sseEvents.js';

export async function streamOpenAiTranslation({
  apiKey,
  baseUrl,
  model,
  onDelta,
  prompt,
  selectedText,
}: {
  apiKey: string;
  baseUrl: string;
  model: string;
  onDelta: (text: string) => void;
  prompt: string;
  selectedText: string;
}) {
  const upstreamResponse = await fetch(`${baseUrl}/responses`, {
    body: JSON.stringify({
      input: buildTranslationPrompt(prompt, selectedText),
      model,
      stream: true,
    }),
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  if (!upstreamResponse.ok) {
    throw new Error(`Translation provider rejected the request (${upstreamResponse.status}).`);
  }

  if (!upstreamResponse.body) {
    throw new Error('Translation provider did not return a stream.');
  }

  let translatedText = '';

  for await (const event of parseSseStream(upstreamResponse.body)) {
    if (!event.data || event.data === '[DONE]') {
      continue;
    }

    const delta = extractOpenAiTextDelta(event.data);

    if (!delta) {
      continue;
    }

    translatedText += delta;
    onDelta(delta);
  }

  return translatedText;
}

export async function translateWithDeepLx({
  apiKey,
  baseUrl,
  onDelta,
  selectedText,
  targetLang,
}: {
  apiKey: string;
  baseUrl: string;
  onDelta: (text: string) => void;
  selectedText: string;
  targetLang: string;
}) {
  const upstreamResponse = await fetch(getDeepLxTranslateUrl(baseUrl), {
    body: JSON.stringify({
      source_lang: 'auto',
      target_lang: targetLang,
      text: selectedText,
    }),
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  if (!upstreamResponse.ok) {
    throw new Error(`Translation provider rejected the request (${upstreamResponse.status}).`);
  }

  const payload = await upstreamResponse.json() as {data?: unknown; message?: unknown};

  if (typeof payload.data !== 'string') {
    throw new Error(typeof payload.message === 'string' ? payload.message : 'DeepLX response did not include translated text.');
  }

  onDelta(payload.data);
  return payload.data;
}

function extractOpenAiTextDelta(data: string) {
  try {
    const payload = JSON.parse(data) as {
      delta?: unknown;
      output_text?: unknown;
      type?: unknown;
    };

    if (
      payload.type === 'response.output_text.delta' &&
      typeof payload.delta === 'string'
    ) {
      return payload.delta;
    }

    if (
      payload.type === 'response.output_text.done' &&
      typeof payload.output_text === 'string'
    ) {
      return '';
    }
  } catch {
    return '';
  }

  return '';
}

function buildTranslationPrompt(prompt: string, selectedText: string) {
  const trimmedPrompt = prompt.trim();
  return trimmedPrompt ? `${trimmedPrompt}\n\n${selectedText}` : selectedText;
}

function getDeepLxTranslateUrl(baseUrl: string) {
  return baseUrl.endsWith('/translate') ? baseUrl : `${baseUrl}/translate`;
}
