import {fetchWithTimeout, readTimeoutEnvironmentVariable} from '../http/upstreamRequest.js';
import {parseSseStream} from './sseEvents.js';
import {parseTranslationModel} from './translationModel.js';

const defaultTranslationTimeoutMs = 120_000;

interface LlmTranslationRequest {
  apiKey: string;
  baseUrl: string;
  imageDataUrl?: string;
  model: string;
  onDelta: (text: string) => void;
  onThinking?: (text: string) => void;
  prompt: string;
  selectedText: string;
  signal?: AbortSignal;
}

export async function streamOpenAiTranslation({
  apiKey,
  baseUrl,
  imageDataUrl,
  model,
  onDelta,
  onThinking,
  prompt,
  selectedText,
  signal,
}: LlmTranslationRequest) {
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

    const {text, thinking} = extractOpenAiStreamChunk(event.data);

    if (thinking) {
      onThinking?.(thinking);
    }

    if (text) {
      translatedText += text;
      onDelta(text);
    }
  }

  return translatedText;
}

export async function streamGeminiTranslation({
  apiKey,
  baseUrl,
  imageDataUrl,
  model,
  onDelta,
  onThinking,
  prompt,
  selectedText,
  signal,
}: LlmTranslationRequest) {
  const {model: modelName, reasoning} = parseTranslationModel(model)!;
  const thinkingConfig = buildGeminiThinkingConfig(modelName, reasoning?.effort);
  const upstreamResponse = await fetchWithTimeout(
    getGeminiStreamGenerateContentUrl(baseUrl, modelName),
    {
      body: JSON.stringify({
        contents: [
          {
            parts: buildGeminiTranslationParts(prompt, selectedText, imageDataUrl),
            role: 'user',
          },
        ],
        ...(thinkingConfig ? {generationConfig: {thinkingConfig}} : {}),
      }),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      method: 'POST',
      signal,
    },
    getTranslationTimeoutMs(),
  );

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

    const {text, thinking} = extractGeminiStreamChunk(event.data);

    if (thinking) {
      onThinking?.(thinking);
    }

    if (text) {
      translatedText += text;
      onDelta(text);
    }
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

function extractOpenAiStreamChunk(data: string) {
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
      return {text: payload.delta, thinking: ''};
    }

    if (
      (payload.type === 'response.reasoning_summary_text.delta'
        || payload.type === 'response.reasoning_text.delta') &&
      typeof payload.delta === 'string'
    ) {
      return {text: '', thinking: payload.delta};
    }

    if (
      payload.type === 'response.output_text.done' &&
      typeof payload.output_text === 'string'
    ) {
      return {text: '', thinking: ''};
    }
  } catch {
    return {text: '', thinking: ''};
  }

  return {text: '', thinking: ''};
}

function extractGeminiStreamChunk(data: string) {
  try {
    const payload = JSON.parse(data) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: unknown;
            thought?: unknown;
          }>;
        };
      }>;
    };
    const parts = payload.candidates?.[0]?.content?.parts;

    if (!Array.isArray(parts)) {
      return {text: '', thinking: ''};
    }

    let text = '';
    let thinking = '';

    for (const part of parts) {
      if (typeof part.text !== 'string') {
        continue;
      }

      if (part.thought === true) {
        thinking += part.text;
      } else {
        text += part.text;
      }
    }

    return {text, thinking};
  } catch {
    return {text: '', thinking: ''};
  }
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

function buildGeminiTranslationParts(
  prompt: string,
  selectedText: string,
  imageDataUrl?: string,
) {
  const text = buildTranslationPrompt(prompt, selectedText);
  const parts: Array<
    {text: string}
    | {inlineData: {data: string; mimeType: string}}
  > = [];

  if (text) {
    parts.push({text});
  }

  if (imageDataUrl) {
    const parsedImage = parseImageDataUrl(imageDataUrl);

    if (parsedImage) {
      parts.push({inlineData: parsedImage});
    }
  }

  return parts;
}

function parseImageDataUrl(imageDataUrl: string) {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(imageDataUrl);

  if (!match?.[1] || !match[2]) {
    return null;
  }

  return {
    data: match[2],
    mimeType: match[1],
  };
}

function buildGeminiThinkingConfig(
  modelName: string,
  effort?: 'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max',
) {
  const normalizedModel = modelName.replace(/^models\//i, '').toLowerCase();

  if (!effort) {
    return isGeminiThinkingModel(normalizedModel) ? {includeThoughts: true} : undefined;
  }

  if (normalizedModel.startsWith('gemini-2.5')) {
    const budgetByEffort: Record<typeof effort, number> = {
      high: 16_384,
      low: 2_048,
      max: 24_576,
      medium: 8_192,
      minimal: 1_024,
      none: 0,
      xhigh: 24_576,
    };
    const thinkingBudget = budgetByEffort[effort];

    return {
      ...(thinkingBudget > 0 ? {includeThoughts: true} : {}),
      thinkingBudget,
    };
  }

  const levelByEffort: Record<typeof effort, string> = {
    high: 'HIGH',
    low: 'LOW',
    max: 'HIGH',
    medium: 'MEDIUM',
    minimal: 'MINIMAL',
    none: 'MINIMAL',
    xhigh: 'HIGH',
  };

  return {
    ...(effort !== 'none' ? {includeThoughts: true} : {}),
    thinkingLevel: levelByEffort[effort],
  };
}

function isGeminiThinkingModel(normalizedModel: string) {
  return /^gemini-(?:2\.5|[3-9]\b|[3-9][.-])/.test(normalizedModel)
    || normalizedModel.includes('thinking');
}

export function getGeminiStreamGenerateContentUrl(baseUrl: string, modelName: string) {
  const trimmedBaseUrl = baseUrl.trim().replace(/\/+$/, '');

  if (trimmedBaseUrl.includes(':streamGenerateContent')) {
    return trimmedBaseUrl.includes('alt=sse')
      ? trimmedBaseUrl
      : `${trimmedBaseUrl}${trimmedBaseUrl.includes('?') ? '&' : '?'}alt=sse`;
  }

  const normalizedModelName = modelName.replace(/^models\//i, '');
  const modelPath = `models/${encodeURIComponent(normalizedModelName)}`;
  const versionedBaseUrl = /\/v\d+(?:alpha|beta)?$/i.test(trimmedBaseUrl)
    ? trimmedBaseUrl
    : `${trimmedBaseUrl}/v1beta`;

  return `${versionedBaseUrl}/${modelPath}:streamGenerateContent?alt=sse`;
}

function getDeepLxTranslateUrl(baseUrl: string) {
  return baseUrl.endsWith('/translate') ? baseUrl : `${baseUrl}/translate`;
}

function getTranslationTimeoutMs() {
  return readTimeoutEnvironmentVariable('KOYOMI_TRANSLATION_TIMEOUT_MS', defaultTranslationTimeoutMs);
}
