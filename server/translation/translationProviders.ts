import {fetchWithTimeout, readTimeoutEnvironmentVariable} from '../http/upstreamRequest.js';
import {parseSseStream} from './sseEvents.js';
import {parseTranslationModel} from './translationModel.js';

const defaultTranslationTimeoutMs = 120_000;

export async function streamOpenAiTranslation({
  apiKey,
  baseUrl,
  imageDataUrl,
  model,
  onDelta,
  prompt,
  selectedText,
  signal,
}: {
  apiKey: string;
  baseUrl: string;
  imageDataUrl?: string;
  model: string;
  onDelta: (text: string) => void;
  prompt: string;
  selectedText: string;
  signal?: AbortSignal;
}) {
  const {model: modelName, reasoning} = parseTranslationModel(model)!;
  const upstreamResponse = await fetchWithTimeout(`${baseUrl}/responses`, {
    body: JSON.stringify({
      input: buildOpenAiTranslationInput(prompt, selectedText, imageDataUrl),
      model: modelName,
      ...(reasoning ? {reasoning} : {}),
      stream: true,
    }),
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
    signal,
  }, getTranslationTimeoutMs());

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
  signal,
  targetLang,
}: {
  apiKey: string;
  baseUrl: string;
  onDelta: (text: string) => void;
  selectedText: string;
  signal?: AbortSignal;
  targetLang: string;
}) {
  const upstreamResponse = await fetchWithTimeout(getDeepLxTranslateUrl(baseUrl), {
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
    signal,
  }, getTranslationTimeoutMs());

  if (!upstreamResponse.ok) {
    throw new Error(`Translation provider rejected the request (${upstreamResponse.status}).`);
  }

  const payload = await upstreamResponse.json() as {data?: unknown; message?: unknown};

  if (typeof payload.data !== 'string') {
    throw new Error('DeepLX response did not include translated text.');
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
  const trimmedSelectedText = selectedText.trim();

  if (trimmedPrompt && trimmedSelectedText) {
    return `${trimmedPrompt}\n\n${trimmedSelectedText}`;
  }

  return trimmedPrompt || trimmedSelectedText;
}

function buildOpenAiTranslationInput(
  prompt: string,
  selectedText: string,
  imageDataUrl?: string,
) {
  const text = buildTranslationPrompt(prompt, selectedText);

  if (!imageDataUrl) {
    return text;
  }

  return [{
    content: [
      ...(text ? [{text, type: 'input_text'}] : []),
      {
        detail: 'high',
        image_url: imageDataUrl,
        type: 'input_image',
      },
    ],
    role: 'user',
  }];
}

function getDeepLxTranslateUrl(baseUrl: string) {
  return baseUrl.endsWith('/translate') ? baseUrl : `${baseUrl}/translate`;
}

function getTranslationTimeoutMs() {
  return readTimeoutEnvironmentVariable('KOYOMI_TRANSLATION_TIMEOUT_MS', defaultTranslationTimeoutMs);
}
